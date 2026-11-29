import {BadRequestException,Body,Controller,Delete,ForbiddenException,Get,Headers,HttpCode,Param,ParseUUIDPipe,Post,UnauthorizedException} from '@nestjs/common';
import {JwtTokenVerifier} from './token-verifier.js';import {WebhooksService} from './webhooks.service.js';import type {WebhookSubscription} from './types.js';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
@Controller('autos/v1/webhooks')
export class WebhooksController{
 constructor(private readonly s:WebhooksService,private readonly tokens:JwtTokenVerifier){}
 private async owner(a?:string){if(!a||!/^Bearer [^\s]+$/i.test(a))throw new UnauthorizedException();const p=await this.tokens.verify(a.slice(7));if(!p.scopes.includes('autos:webhooks'))throw new ForbiddenException();return p.sub;}
 @Get() async list(@Headers('authorization') a?:string){return this.s.list(await this.owner(a));}
 @Post() async create(@Body() b:WebhookSubscription,@Headers('authorization') a?:string){
  const owner=await this.owner(a);
  if(!b||typeof b.id!=='string'||!uuid.test(b.id)||typeof b.url!=='string'||b.url.length>2048||!Array.isArray(b.events)||!b.events.length||b.events.length>3||new Set(b.events).size!==b.events.length||b.events.some(e=>!['CAR_ORDER_CONFIRMED','CAR_ORDER_CANCELLED','DEPOT_UPDATE'].includes(e))||(b.secret!==undefined&&(typeof b.secret!=='string'||b.secret.length>1024)))throw new BadRequestException('Suscripción inválida');
  let u:URL;try{u=new URL(b.url);}catch{throw new BadRequestException('URL inválida');}
  const test=process.env.NODE_ENV!=='production'&&process.env.WEBHOOK_ALLOW_LOOPBACK==='true'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname);
  if((u.protocol!=='https:'&&!(test&&u.protocol==='http:'))||u.username||u.password||u.hash)throw new BadRequestException('Destino HTTPS requerido');
  return this.s.create(b,owner);
 }
 @Delete(':id') @HttpCode(204) async remove(@Param('id',ParseUUIDPipe) id:string,@Headers('authorization') a?:string){await this.s.remove(id,await this.owner(a));}
}
