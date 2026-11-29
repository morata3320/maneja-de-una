import { CanActivate, ExecutionContext, ForbiddenException, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';

@Injectable()
export class AdminGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{headers: {authorization?: string}}>();
    const authorization = request.headers.authorization;
    if (!authorization || !/^Bearer [^\s]+$/i.test(authorization)) throw new UnauthorizedException();
    const base = process.env.USERS_SERVICE_URL;
    if (!base) throw new ServiceUnavailableException('Identity service not configured');
    let response: Response;
    try {
      response = await fetch(new URL('/api/v2/auth/identity', base), {
        headers: {authorization}, signal: AbortSignal.timeout(3000), redirect: 'error',
      });
    } catch {
      throw new ServiceUnavailableException('Identity service unavailable');
    }
    if (response.status === 401) throw new UnauthorizedException();
    if (response.status === 403) throw new ForbiddenException();
    if (!response.ok) throw new ServiceUnavailableException('Identity service unavailable');
    const identity = await response.json().catch(() => null) as {id?: string; role?: string; status?: string} | null;
    if (!identity?.id || identity.status !== 'ACTIVE') throw new UnauthorizedException();
    if (identity.role !== 'ADMIN') throw new ForbiddenException();
    return true;
  }
}
