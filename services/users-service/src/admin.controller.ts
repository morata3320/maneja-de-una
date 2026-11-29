import {Body,Controller,Delete,ForbiddenException,Get,Headers,HttpCode,Param,ParseUUIDPipe,Patch,Post,Put,Query,UnauthorizedException} from '@nestjs/common';
import {IsEmail,IsIn,IsOptional,IsString,Length,Matches,MaxLength} from 'class-validator';
import {RegisterDto} from './users.controller.js';
import {IsEcuadorianCedula,Lowercase,Trim} from './validation.js';
import {UsersService} from './users.service.js';
const namePattern=/^[\p{L}][\p{L} .'-]*$/u;
class Create extends RegisterDto {
 @IsOptional() @IsIn(['USER','ADMIN']) role?:'USER'|'ADMIN';
 @IsOptional() @IsIn(['ACTIVE','INACTIVE','SUSPENDED']) status?:'ACTIVE'|'INACTIVE'|'SUSPENDED';
}
class SelfUpdate {
 @IsOptional() @Trim() @Length(2,50) @Matches(namePattern) firstName?:string;
 @IsOptional() @Trim() @Length(2,50) @Matches(namePattern) lastName?:string;
 @IsOptional() @Trim() @Matches(/^\+?\d{7,15}$/) phone?:string;
 @IsOptional() @Matches(/^\d{10}$/) @IsEcuadorianCedula() cedula?:string;
}
class Update extends SelfUpdate {
 @IsOptional() @Lowercase() @IsEmail() @MaxLength(254) email?:string;
 @IsOptional() @IsIn(['USER','ADMIN']) role?:'USER'|'ADMIN';
 @IsOptional() @IsIn(['ACTIVE','INACTIVE','SUSPENDED']) status?:'ACTIVE'|'INACTIVE'|'SUSPENDED';
 @IsOptional() @IsString() @Length(8,72) @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/) password?:string;
}
class Status {@IsIn(['ACTIVE','INACTIVE','SUSPENDED']) status!:'ACTIVE'|'INACTIVE'|'SUSPENDED';}
@Controller('api/v2/users')
export class AdminUsersController {
 constructor(private readonly s:UsersService){}
 private async actor(a?:string,admin=false){
  if(!a||!/^Bearer [^\s]+$/i.test(a))throw new UnauthorizedException();
  const u=await this.s.me(a.slice(7));if(admin&&u.role!=='ADMIN')throw new ForbiddenException();return u;
 }
 @Get() async list(@Headers('authorization') a:string|undefined,@Query() q:Record<string,unknown>){await this.actor(a,true);return this.s.list(q);}
 @Get('me') me(@Headers('authorization') a?:string){return this.actor(a);}
 @Patch('me') async self(@Headers('authorization') a:string|undefined,@Body() b:SelfUpdate){const u=await this.actor(a);return this.s.update(u.id,{...b},true);}
 @Get(':id') async get(@Headers('authorization') a:string|undefined,@Param('id',ParseUUIDPipe) id:string){await this.actor(a,true);return this.s.user(id);}
 @Post() async create(@Headers('authorization') a:string|undefined,@Body() b:Create){await this.actor(a,true);return this.s.register(b,b.role??'USER',b.status??'ACTIVE');}
 @Put(':id') async put(@Headers('authorization') a:string|undefined,@Param('id',ParseUUIDPipe) id:string,@Body() b:Create){await this.actor(a,true);return this.s.update(id,{...b});}
 @Patch(':id/status') async status(@Headers('authorization') a:string|undefined,@Param('id',ParseUUIDPipe) id:string,@Body() b:Status){await this.actor(a,true);return this.s.update(id,{status:b.status});}
 @Patch(':id') async patch(@Headers('authorization') a:string|undefined,@Param('id',ParseUUIDPipe) id:string,@Body() b:Update){await this.actor(a,true);return this.s.update(id,{...b});}
 @Delete(':id') @HttpCode(204) async remove(@Headers('authorization') a:string|undefined,@Param('id',ParseUUIDPipe) id:string){await this.actor(a,true);return this.s.remove(id);}
}
