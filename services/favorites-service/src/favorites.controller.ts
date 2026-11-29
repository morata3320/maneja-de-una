import {
  Controller, Delete, Get, Headers, HttpCode, Param, ParseUUIDPipe, Post,
  ServiceUnavailableException, UnauthorizedException,
} from '@nestjs/common';
import { FavoritesService } from './favorites.service.js';

@Controller(['api/v1/favorites', 'api/v2/favorites'])
export class FavoritesController {
  constructor(private readonly s: FavoritesService) {}

  private async user(authorization?: string): Promise<string> {
    if (!authorization || !/^Bearer [^\s]+$/i.test(authorization)) {
      throw new UnauthorizedException();
    }
    const base = process.env.USERS_SERVICE_URL;
    if (!base) throw new ServiceUnavailableException('Identity service not configured');
    let response: Response;
    try {
      response = await fetch(new URL('/api/v2/auth/me', base), {
        headers: { authorization },
        signal: AbortSignal.timeout(3000),
        redirect: 'error',
      });
    } catch {
      throw new ServiceUnavailableException('Identity service unavailable');
    }
    if (response.status === 401 || response.status === 403) throw new UnauthorizedException();
    if (!response.ok) throw new ServiceUnavailableException('Identity service unavailable');
    const identity = await response.json().catch(() => null) as { id?: string; role?: string } | null;
    if (typeof identity?.id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identity.id)) {
      throw new UnauthorizedException('Invalid identity');
    }
    return identity.id;
  }

  @Get()
  async list(@Headers('authorization') a?: string) {
    return this.s.list(await this.user(a));
  }

  @Post(':vehicleId')
  async add(@Headers('authorization') a: string | undefined, @Param('vehicleId', ParseUUIDPipe) v: string) {
    return this.s.add(await this.user(a), v);
  }

  @Delete(':vehicleId')
  @HttpCode(204)
  async remove(@Headers('authorization') a: string | undefined, @Param('vehicleId', ParseUUIDPipe) v: string) {
    await this.s.remove(await this.user(a), v);
  }
}
