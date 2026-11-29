import {ForbiddenException,ServiceUnavailableException,UnauthorizedException} from '@nestjs/common';
export type Actor={id:string;role:'USER'|'ADMIN';status:'ACTIVE'};
export async function actor(a?:string,admin=false):Promise<Actor>{
 if(!a||!/^Bearer [^\s]+$/i.test(a))throw new UnauthorizedException();
 const base=process.env.USERS_SERVICE_URL;if(!base)throw new ServiceUnavailableException('Identidad no configurada');
 let r:Response;try{r=await fetch(new URL('/api/v2/auth/identity',base),{headers:{authorization:a},signal:AbortSignal.timeout(3000),redirect:'error'});}catch{throw new ServiceUnavailableException('Identidad no disponible');}
 if(r.status===401||r.status===403)throw new UnauthorizedException();if(!r.ok)throw new ServiceUnavailableException('Identidad no disponible');
 const u=await r.json() as Actor;
 if(typeof u.id!=='string'||!['USER','ADMIN'].includes(u.role)||u.status!=='ACTIVE')throw new UnauthorizedException();
 if(admin&&u.role!=='ADMIN')throw new ForbiddenException();return u;
}
