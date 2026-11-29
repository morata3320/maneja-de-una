import {captureTrace} from './trace-context.js';
import {BadRequestException,Body,ConflictException,Controller,Get,Headers,Injectable,NotFoundException,Post,ServiceUnavailableException,UseGuards} from '@nestjs/common';
import {IsIn,IsNumber,IsUUID,Min,Max} from 'class-validator';
import {createHash,randomUUID} from 'node:crypto';
import {DataSource,type EntityManager} from 'typeorm';
import {InternalGuard} from './internal.guard.js';
class Authorize {
 @IsUUID() reservation_id!:string;
 @IsNumber({maxDecimalPlaces:2}) @Min(0.01) @Max(10000000) amount!:number;
 @IsIn(['USD']) currency!:string;
}
class Refund {@IsUUID() reservation_id!:string;}
type Payment={id:string;reservation_id:string;amount:string;currency:string;status:string};
type Prior={request_hash:string|null;response:Record<string,unknown>};
const keyPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
@Injectable()
export class Database {
 readonly db=new DataSource({type:'postgres',url:process.env.DATABASE_URL!});
 private opening?:Promise<DataSource>;
 async get(){if(this.db.isInitialized)return this.db;if(!this.opening)this.opening=this.db.initialize().finally(()=>{this.opening=undefined;});return this.opening;}
}
@Injectable()
export class PaymentsService{
 constructor(private readonly database:Database){}
 async ready(){try{await(await this.database.get()).query('SELECT 1');return {status:'ready'};}catch{throw new ServiceUnavailableException();}}
 private async execute(key:string|undefined,id:string,operation:string,input:unknown,fn:(m:EntityManager)=>Promise<Record<string,unknown>>){
  if(!key||!keyPattern.test(key))throw new BadRequestException('Idempotency-Key UUIDv4 requerida');
  const hash=createHash('sha256').update(JSON.stringify({operation,input})).digest('hex');
  return (await this.database.get()).transaction(async m=>{
   await m.query("SELECT pg_advisory_xact_lock(hashtextextended('payment-key:'||$1,0))",[key]);
   await m.query("SELECT pg_advisory_xact_lock(hashtextextended('payment-reservation:'||$1,0))",[id]);
   const [old]=await m.query<Prior[]>('SELECT request_hash,response FROM payment_idempotency WHERE idempotency_key=$1',[key]);
   if(old){if(old.request_hash!==hash)throw new ConflictException('Idempotency-Key reutilizada con otros datos');return {...old.response,idempotent:true};}
   const result=await fn(m);
   await m.query('INSERT INTO payment_idempotency(idempotency_key,request_hash,response) VALUES($1,$2,$3)',[key,hash,result]);
   return {...result,idempotent:false};
  });
 }
 private async event(m:EntityManager,type:string,p:Payment,c?:string){
  const payload={payment_id:p.id,reservation_id:p.reservation_id,status:p.status,simulated:true};
  await m.query('INSERT INTO payment_outbox(id,event_type,aggregate_id,payload,correlation_id,traceparent) VALUES($1,$2,$3,$4,$5,$6)',[randomUUID(),type,p.id,payload,c??null,captureTrace()]);
  return payload;
 }
 async authorize(input:Authorize,key?:string,c?:string){
  return this.execute(key,input.reservation_id,'authorize',{reservation_id:input.reservation_id,amount:input.amount,currency:input.currency},async m=>{
   const [old]=await m.query<Payment[]>('SELECT * FROM payment_transactions WHERE reservation_id=$1 FOR UPDATE',[input.reservation_id]);
   if(old){if(Number(old.amount)!==input.amount||old.currency!==input.currency||old.status!=='AUTHORIZED')throw new ConflictException('Pago incompatible');return {payment_id:old.id,reservation_id:old.reservation_id,status:old.status,simulated:true};}
   const [p]=await m.query<Payment[]>("INSERT INTO payment_transactions(id,reservation_id,amount,currency,status) VALUES($1,$2,$3,$4,'AUTHORIZED') RETURNING *",[randomUUID(),input.reservation_id,input.amount,input.currency]);
   return this.event(m,'payment.authorized.v1',p,c);
  });
 }
 async refund(input:Refund,key?:string,c?:string){
  return this.execute(key,input.reservation_id,'refund',{reservation_id:input.reservation_id},async m=>{
   const [old]=await m.query<Payment[]>('SELECT * FROM payment_transactions WHERE reservation_id=$1 FOR UPDATE',[input.reservation_id]);
   if(!old)throw new NotFoundException('Pago inexistente');
   if(old.status==='REFUNDED')return {payment_id:old.id,reservation_id:old.reservation_id,status:old.status,simulated:true};
   if(old.status!=='AUTHORIZED')throw new ConflictException('Pago no reembolsable');
   const [p]=await m.query<Payment[]>("UPDATE payment_transactions SET status='REFUNDED',refunded_at=now() WHERE id=$1 RETURNING *",[old.id]);
   return this.event(m,'payment.refunded.v1',p,c);
  });
 }
}
@Controller('api/internal/payments')
export class PaymentsController{
 constructor(private readonly service:PaymentsService){}
 @Get('health') health(){return {status:'ok'};}
 @Get('ready') ready(){return this.service.ready();}
 @Post('authorize') @UseGuards(InternalGuard) authorize(@Body() b:Authorize,@Headers('idempotency-key') key?:string,@Headers('x-correlation-id') c?:string){return this.service.authorize(b,key,c);}
 @Post('refund') @UseGuards(InternalGuard) refund(@Body() b:Refund,@Headers('idempotency-key') key?:string,@Headers('x-correlation-id') c?:string){return this.service.refund(b,key,c);}
}
