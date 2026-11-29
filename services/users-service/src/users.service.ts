import {ConflictException,Injectable,UnauthorizedException} from '@nestjs/common';import {randomUUID} from 'node:crypto';import * as bcrypt from 'bcrypt';import {SignJWT,jwtVerify} from 'jose';import {Database} from './database.js';
type User={id:string;first_name:string;last_name:string;email:string;password_hash:string;role:'USER'|'ADMIN';status:'ACTIVE'|'INACTIVE'|'SUSPENDED'};
@Injectable() export class UsersService{constructor(private readonly database:Database){} private key(){const s=process.env.JWT_SECRET;if(!s||s.length<32)throw new Error('JWT_SECRET requires 32 characters');return new TextEncoder().encode(s)} async register(b:{first_name:string;last_name:string;email:string;password:string;cedula:string;phone:string}){const db=await this.database.db();const id=randomUUID();try{await db.query('INSERT INTO users(id,first_name,last_name,email,password_hash,cedula,phone,role,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[id,b.first_name.trim(),b.last_name.trim(),b.email.trim().toLowerCase(),await bcrypt.hash(b.password,12),b.cedula.trim(),b.phone.trim(),'USER','ACTIVE']);return{id,email:b.email.trim().toLowerCase(),role:'USER'};}catch(e){if((e as {code?:string}).code==='23505')throw new ConflictException('Usuario ya existe.');throw e;}} async login(b:{email:string;password:string}){const db=await this.database.db();const [user]=await db.query<User[]>('SELECT * FROM users WHERE lower(email)=$1',[b.email.trim().toLowerCase()]);if(!user||user.status!=='ACTIVE'||!(await bcrypt.compare(b.password,user.password_hash)))throw new UnauthorizedException('Credenciales inválidas.');const token=await new SignJWT({role:user.role}).setProtectedHeader({alg:'HS256'}).setSubject(user.id).setIssuer('maneja-users-service').setAudience('maneja-api').setIssuedAt().setExpirationTime('1h').sign(this.key());return{access_token:token,user:{id:user.id,email:user.email,role:user.role}};}
  async me(token: string) {
    let subject: string | undefined;
    try {
      const { payload } = await jwtVerify(token, this.key(), {
        algorithms: ['HS256'],
        issuer: 'maneja-users-service',
        audience: 'maneja-api',
      });
      subject = payload.sub;
      if (!subject || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(subject) || typeof payload.exp !== 'number') {
        throw new UnauthorizedException('Token inválido.');
      }
    } catch {
      throw new UnauthorizedException('Token inválido.');
    }
    const db = await this.database.db();
    const [user] = await db.query<User[]>('SELECT id, role, status FROM users WHERE id=$1', [subject]);
    if (!user || user.status !== 'ACTIVE' || !['USER', 'ADMIN'].includes(user.role)) {
      throw new UnauthorizedException('Usuario no autorizado.');
    }
    return { id: user.id, role: user.role };
  }
}
