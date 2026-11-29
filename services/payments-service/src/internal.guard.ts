import {CanActivate,ExecutionContext,Injectable,UnauthorizedException} from '@nestjs/common';
import {timingSafeEqual} from 'node:crypto';
@Injectable()
export class InternalGuard implements CanActivate{
 canActivate(context:ExecutionContext){
  const key=process.env.INTERNAL_SERVICE_KEY;
  const provided=context.switchToHttp().getRequest<{headers:Record<string,string|undefined>}>().headers['x-internal-service-key'];
  if(!key||key.length<32||typeof provided!=='string')throw new UnauthorizedException();
  const a=Buffer.from(key),b=Buffer.from(provided);
  if(a.length!==b.length||!timingSafeEqual(a,b))throw new UnauthorizedException();
  return true;
 }
}
