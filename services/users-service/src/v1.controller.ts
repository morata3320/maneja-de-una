import {BadRequestException,Body,Controller,Get,Headers,HttpCode,Post,Req,UnauthorizedException} from '@nestjs/common';
import {IsEmail,IsString,Length} from 'class-validator';
import {UsersService} from './users.service.js';
class Login {@IsEmail() email!:string;@IsString() @Length(10,72) password!:string;}
class Register extends Login {@IsString() @Length(1,120) name!:string;}
type UserView=Awaited<ReturnType<UsersService['me']>>;
const legacy=(u:UserView)=>({id:u.id,name:u.name,first_name:u.firstName,last_name:u.lastName,cedula:u.cedula,phone:u.phone,email:u.email,role:u.role==='USER'?'CUSTOMER':u.role,active:u.active,status:u.status});
@Controller('api/v1/auth')
export class LegacyAuthController{
 constructor(private readonly s:UsersService){}
 @Post('register') async register(@Body() b:Register){return legacy(await this.s.registerV1(b));}
 @Post('login') @HttpCode(200) async login(@Body() b:Login){if(Buffer.byteLength(b.password,'utf8')>72)throw new BadRequestException('Contraseña excede 72 bytes.');const r=await this.s.login(b);return {accessToken:r.accessToken,user:legacy(r.user)};}
 @Get('me') async me(@Headers('authorization') a?:string){if(!a||!/^Bearer [^\s]+$/i.test(a))throw new UnauthorizedException();return legacy(await this.s.me(a.slice(7)));}
}
@Controller(['api/v1/health','api/v2/health'])
export class LegacyHealthController{
 @Get() health(@Req() request:{url:string}){return {status:'ok',service:'maneja-de-una-api',timestamp:new Date().toISOString(),...(request.url.startsWith('/api/v2/')?{version:'2.0'}:{})};}
}
