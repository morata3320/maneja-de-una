import { Body, Controller, Get, Headers, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';
import {SigningKeys} from './signing-keys.js';
import { UsersService } from './users.service.js';
import { IsEcuadorianCedula, Lowercase, Trim } from './validation.js';

const namePattern = /^[\p{L}][\p{L} .'-]*$/u;
class LoginDto {
  @Lowercase() @IsEmail() @MaxLength(254) email!: string;
  @IsString() @Length(8,72) password!: string;
}
export class RegisterDto extends LoginDto {
  @Trim() @Length(2,50) @Matches(namePattern) firstName!: string;
  @Trim() @Length(2,50) @Matches(namePattern) lastName!: string;
  @Matches(/^\d{10}$/) @IsEcuadorianCedula() cedula!: string;
  @Trim() @Matches(/^\+?\d{7,15}$/) phone!: string;
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/) declare password: string;
}
@Controller('api/v2/auth')
export class UsersController {
  constructor(private readonly users: UsersService,private readonly keys:SigningKeys) {}
  @Get('jwks') jwks(){return this.keys.jwks();}
  @Get('identity') async identity(@Headers('authorization') a?:string){const u=await this.me(a);return {id:u.id,role:u.role,status:u.status};}
  @Post('register') register(@Body() b: RegisterDto) { return this.users.register(b); }
  @Post('login') @HttpCode(200) login(@Body() b: LoginDto) { return this.users.login(b); }
  @Get('me') me(@Headers('authorization') a?: string) {
    if (!a || !/^Bearer [^\s]+$/i.test(a)) throw new UnauthorizedException();
    return this.users.me(a.slice(7));
  }
}
