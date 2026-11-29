import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { SignJWT, jwtVerify } from 'jose';
import { Database } from './database.js';

type User={id:string;first_name:string;last_name:string;email:string;password_hash:string;cedula:string;phone:string;role:'USER'|'ADMIN';status:'ACTIVE'|'INACTIVE'|'SUSPENDED';created_at:Date;updated_at:Date};
const view=(u:User)=>({id:u.id,name:u.first_name+' '+u.last_name,firstName:u.first_name,lastName:u.last_name,email:u.email,cedula:u.cedula,phone:u.phone,role:u.role,status:u.status,active:u.status==='ACTIVE',createdAt:u.created_at,updatedAt:u.updated_at});

@Injectable()
export class UsersService {
  constructor(private readonly database:Database){}
  private key(){
    const s=process.env.JWT_SECRET;
    if(!s||s.length<32)throw new Error('JWT_SECRET requires 32 characters');
    return new TextEncoder().encode(s);
  }
  async register(b:{firstName:string;lastName:string;email:string;password:string;cedula:string;phone:string}){
    if(Buffer.byteLength(b.password,'utf8')>72)throw new BadRequestException('Contraseña excede 72 bytes');
    const db=await this.database.db();
    try{
      const [u]=await db.query<User[]>('INSERT INTO users(id,first_name,last_name,email,password_hash,cedula,phone,role,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',[randomUUID(),b.firstName.trim(),b.lastName.trim(),b.email.trim().toLowerCase(),await bcrypt.hash(b.password,12),b.cedula.trim(),b.phone.trim(),'USER','ACTIVE']);
      return view(u);
    }catch(e){if((e as {code?:string}).code==='23505')throw new ConflictException('Usuario ya existe.');throw e;}
  }
  async login(b:{email:string;password:string}){
    if(Buffer.byteLength(b.password,'utf8')>72)throw new UnauthorizedException('Credenciales inválidas');
    const db=await this.database.db();
    const [user]=await db.query<User[]>('SELECT * FROM users WHERE lower(email)=$1',[b.email.trim().toLowerCase()]);
    const stored=user?.password_hash??await bcrypt.hash('unusable-dummy-password',12);
    const valid=await bcrypt.compare(b.password,stored);
    if(!user||!valid||user.status!=='ACTIVE')throw new UnauthorizedException('Credenciales inválidas');
    const accessToken=await new SignJWT({email:user.email,role:user.role}).setProtectedHeader({alg:'HS256'}).setSubject(user.id).setIssuer('urn:maneja:internal').setAudience('maneja-web').setIssuedAt().setExpirationTime(process.env.JWT_EXPIRES_IN??'1h').sign(this.key());
    return {accessToken,user:view(user)};
  }
  async me(token:string){
    let subject:string|undefined;
    try{
      const {payload}=await jwtVerify(token,this.key(),{algorithms:['HS256'],issuer:['urn:maneja:internal','maneja-users-service'],audience:['maneja-web','maneja-api']});
      const aud=Array.isArray(payload.aud)?payload.aud:[payload.aud];
      const validPair=(payload.iss==='urn:maneja:internal'&&aud.includes('maneja-web'))||(payload.iss==='maneja-users-service'&&aud.includes('maneja-api'));
      subject=payload.sub;
      if(!validPair||!subject||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(subject)||typeof payload.exp!=='number')throw new UnauthorizedException();
    }catch{throw new UnauthorizedException('Token inválido.');}
    const [user]=await(await this.database.db()).query<User[]>('SELECT * FROM users WHERE id=$1',[subject]);
    if(!user||user.status!=='ACTIVE'||!['USER','ADMIN'].includes(user.role))throw new UnauthorizedException('Usuario no autorizado.');
    return view(user);
  }
}
