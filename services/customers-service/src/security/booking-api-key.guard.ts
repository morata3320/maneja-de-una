import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';

@Injectable()
export class BookingApiKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const expected = process.env.BOOKING_API_KEY;
    const request = context.switchToHttp().getRequest<{ header(name: string): string | undefined }>();
    const provided = request.header('x-api-key');
    if (!expected || !provided) throw new UnauthorizedException('X-API-Key requerida.');
    const a = Buffer.from(provided); const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new UnauthorizedException('X-API-Key inválida.');
    return true;
  }
}
