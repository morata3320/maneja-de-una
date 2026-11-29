import { BadRequestException, ConflictException, Injectable, UnauthorizedException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import {SigningKeys} from './signing-keys.js';
import { Database } from './database.js';

type User={id:string;first_name:string;last_name:string;email:string;password_hash:string;cedula:string;phone:string;role:'USER'|'ADMIN';status:'ACTIVE'|'INACTIVE'|'SUSPENDED';created_at:Date;updated_at:Date};
const view=(u:User)=>({id:u.id,name:(u.first_name+' '+u.last_name).trim(),firstName:u.first_name,lastName:u.last_name,email:u.email,cedula:u.cedula,phone:u.phone,role:u.role,status:u.status,active:u.status==='ACTIVE',createdAt:u.created_at,updatedAt:u.updated_at});

@Injectable()
export class UsersService {
  constructor(private readonly database:Database,private readonly keys:SigningKeys){}
  async register(b:{firstName:string;lastName:string;email:string;password:string;cedula:string;phone:string},role:User['role']='USER',status:User['status']='ACTIVE'){
    if(Buffer.byteLength(b.password,'utf8')>72)throw new BadRequestException('Contraseña excede 72 bytes');
    const db=await this.database.db();
    try{
      const [u]=await db.query<User[]>('INSERT INTO users(id,first_name,last_name,email,password_hash,cedula,phone,role,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',[randomUUID(),b.firstName.trim(),b.lastName.trim(),b.email.trim().toLowerCase(),await bcrypt.hash(b.password,12),b.cedula.trim(),b.phone.trim(),role,status]);
      return view(u);
    }catch(e){if((e as {code?:string}).code==='23505')throw new ConflictException('Usuario ya existe.');throw e;}
  }
  async registerV1(b:{name:string;email:string;password:string}){
    if(Buffer.byteLength(b.password,'utf8')>72||!b.name.trim())throw new BadRequestException('Datos inválidos');
    const db=await this.database.db();
    try{const [u]=await db.query<User[]>('INSERT INTO users(id,first_name,last_name,email,password_hash,role,status) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *',[randomUUID(),b.name.trim(),'',b.email.trim().toLowerCase(),await bcrypt.hash(b.password,12),'USER','ACTIVE']);return view(u);}
    catch(e){if((e as {code?:string}).code==='23505')throw new ConflictException('Email ya registrado.');throw e;}
  }
  async login(b:{email:string;password:string}){
    if(Buffer.byteLength(b.password,'utf8')>72)throw new UnauthorizedException('Credenciales inválidas');
    const db=await this.database.db();
    const [user]=await db.query<User[]>('SELECT * FROM users WHERE lower(email)=$1',[b.email.trim().toLowerCase()]);
    const stored=user?.password_hash??await bcrypt.hash('unusable-dummy-password',12);
    const valid=await bcrypt.compare(b.password,stored);
    if(!user||!valid||user.status!=='ACTIVE')throw new UnauthorizedException('Credenciales inválidas');
    const accessToken=await this.keys.sign(user);
    return {accessToken,user:view(user)};
  }
  async me(token:string){
    let subject:string|undefined;
    try{
      const payload=await this.keys.verify(token);
      subject=payload.sub;
      if(!subject||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(subject)||typeof payload.exp!=='number')throw new UnauthorizedException();
    }catch{throw new UnauthorizedException('Token inválido.');}
    const [user]=await(await this.database.db()).query<User[]>('SELECT * FROM users WHERE id=$1',[subject]);
    if(!user||user.status!=='ACTIVE'||!['USER','ADMIN'].includes(user.role))throw new UnauthorizedException('Usuario no autorizado.');
    return view(user);
  }
  async user(id:string){
    const [u]=await(await this.database.db()).query<User[]>('SELECT * FROM users WHERE id=$1',[id]);
    if(!u)throw new NotFoundException('Usuario no encontrado');return view(u);
  }
  async list(q:Record<string,unknown>){
    const page=Number(q.page??1),limit=Number(q.limit??20);
    if(!Number.isSafeInteger(page)||page<1||page>100000||!Number.isInteger(limit)||limit<1||limit>100)throw new BadRequestException('Paginación inválida');
    const vals:unknown[]=[],conditions:string[]=[];
    if(typeof q.search==='string'){vals.push('%'+q.search+'%');conditions.push(`(first_name ILIKE ${vals.length} OR last_name ILIKE ${vals.length} OR email ILIKE ${vals.length})`);}
    for(const [k,allowed] of [['role',['USER','ADMIN']],['status',['ACTIVE','INACTIVE','SUSPENDED']]] as const){
      if(q[k]!==undefined){if(!(allowed as readonly unknown[]).includes(q[k]))throw new BadRequestException('Filtro inválido');vals.push(q[k]);conditions.push(k+'=+vals.length);}
    }
    const where=conditions.length?' WHERE '+conditions.join(' AND '):'',db=await this.database.db();
    const [count]=await db.query<Array<{count:string}>>('SELECT count(*) count FROM users'+where,vals);
    const rows=await db.query<User[]>(`SELECT * FROM users${where} ORDER BY created_at DESC,id LIMIT ${vals.length+1} OFFSET ${vals.length+2}`,[...vals,limit,(page-1)*limit]);
    return {data:rows.map(view),total:Number(count.count),page,limit,_links:{self:{href:'/api/v2/users?page='+page+'&limit='+limit}}};
  }
  async update(id:string,b:Record<string,unknown>,self=false){
    const fields:Record<string,string>={firstName:'first_name',lastName:'last_name',cedula:'cedula',phone:'phone',email:'email',role:'role',status:'status'};
    const entries=Object.entries(b).filter(([k,v])=>v!==undefined&&k!=='password');
    if(entries.some(([k,v])=>!Object.hasOwn(fields,k)||v===null||self&&['role','status','email'].includes(k)))throw new BadRequestException('Campo no permitido');
    if(!entries.length)return this.user(id);
    const db=await this.database.db();
    try{return await db.transaction(async m=>{
      // Serialize administrative demotions to preserve at least one active administrator.
      await m.query("SELECT pg_advisory_xact_lock(hashtext('users-admin-policy'))");
      const [old]=await m.query<User[]>('SELECT * FROM users WHERE id=$1 FOR UPDATE',[id]);
      if(!old)throw new NotFoundException('Usuario no encontrado');
      if(old.role==='ADMIN'&&old.status==='ACTIVE'&&((b.role!==undefined&&b.role!=='ADMIN')||(b.status!==undefined&&b.status!=='ACTIVE'))){
        const [count]=await m.query<Array<{n:string}>>("SELECT count(*) n FROM users WHERE role='ADMIN' AND status='ACTIVE'");
        if(Number(count.n)<=1)throw new ForbiddenException('Debe existir un administrador activo');
      }
      const [u]=await m.query<User[]>(`UPDATE users SET ${entries.map(([k],i)=>fields[k]+'=+(i+1)).join(',')},updated_at=now() WHERE id=${entries.length+1} RETURNING *`,[...entries.map(([,v])=>v),id]);
      return view(u);
    });}catch(e){if((e as {code?:string}).code==='23505')throw new ConflictException('Usuario ya existe.');throw e;}
  }
  async remove(id:string){
    const u=await this.user(id);
    if(u.role==='ADMIN')throw new ForbiddenException('No se puede eliminar una cuenta administradora.');
    // Hard delete would orphan historical records in other domains. Fail closed until
    // the cross-domain deletion policy and reconciliation exist.
    throw new ConflictException('Eliminación física pendiente de verificar referencias distribuidas; puede desactivar la cuenta.');
  }
}
