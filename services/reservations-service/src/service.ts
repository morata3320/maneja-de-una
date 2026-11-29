import {captureTrace} from './trace-context.js';
import {BadRequestException,Body,ConflictException,Controller,Get,Headers,Injectable,NotFoundException,ForbiddenException,Param,ParseUUIDPipe,Post,ServiceUnavailableException,UseGuards} from '@nestjs/common';
import {IsDateString,IsString,IsUUID,MaxLength,MinLength,IsOptional} from 'class-validator';
import {createHash,randomUUID} from 'node:crypto';
import {DataSource,type EntityManager} from 'typeorm';
import {InternalGuard} from './internal.guard.js';
export class RequestReservation {
 @IsUUID() vehicle_id!:string; @IsUUID() client_id!:string;
 @IsDateString() pickup_at!:string; @IsDateString() dropoff_at!:string;
 @IsString() @MinLength(1) @MaxLength(200) correlation_id!:string;
 @IsOptional() @IsString() @MinLength(1) @MaxLength(200) owner_id?:string;
}
export type Reservation={id:string;pnr:string;vehicle_id:string;client_id:string|null;owner_id:string|null;pickup_at:Date;dropoff_at:Date;status:string;correlation_id:string;amount:string|null;currency:string;payment_id:string|null;previous_status:string|null;route:Row|null;vehicle_snapshot:Row|null;extras:string[];driver:Row;created_at:Date;updated_at:Date;payer_id:string|null;card_brand:string|null;card_last4:string|null;payment_reference:string|null};
export type Saga={reservation_id:string;state:string;step:string;payment_key:string|null;refund_key:string|null;last_error:string|null};
type WebInput={pickupDepotId?:number;dropoffLocation?:string;extras?:string[];driver?:Record<string,unknown>};
type Row=Record<string,unknown>;
type Prior={request_hash:string|null;response:{reservation_id:string}};
const keyPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const zoned=(v:string)=>/(?:Z|[+-]\d{2}:\d{2})$/i.test(v);
@Injectable()
export class Database{
 readonly db=new DataSource({type:'postgres',url:process.env.DATABASE_URL!});
 private opening?:Promise<DataSource>;
 async get(){if(this.db.isInitialized)return this.db;if(!this.opening)this.opening=this.db.initialize().finally(()=>{this.opening=undefined;});return this.opening;}
}
export async function emit(m:EntityManager,r:Reservation,type:string,payload:unknown){
 await m.query('INSERT INTO reservation_outbox(id,event_type,aggregate_id,payload,correlation_id,traceparent) VALUES($1,$2,$3,$4,$5,$6)',[randomUUID(),type,r.id,payload,r.correlation_id,captureTrace()]);
}
export async function state(m:EntityManager,id:string,status:string,step:string,sagaState:string,error:string|null=null){
 await m.query('UPDATE reservations SET status=$2,updated_at=now() WHERE id=$1',[id,status]);
 await m.query('UPDATE reservation_sagas SET state=$2,step=$3,last_error=$4,updated_at=now() WHERE reservation_id=$1',[id,sagaState,step,error]);
}
@Injectable()
export class ReservationsService{
 constructor(private readonly database:Database){}
 async ready(){try{await(await this.database.get()).query('SELECT 1');return {status:'ready'};}catch{throw new ServiceUnavailableException();}}
 async get(id:string){const db=await this.database.get();const [r]=await db.query<Reservation[]>('SELECT * FROM reservations WHERE id=$1',[id]);if(!r)throw new NotFoundException();const [s]=await db.query<Saga[]>('SELECT * FROM reservation_sagas WHERE reservation_id=$1',[id]);return {reservation_id:r.id,pnr:r.pnr,vehicle_id:r.vehicle_id,client_id:r.client_id,pickup_at:r.pickup_at,dropoff_at:r.dropoff_at,status:r.status,amount:Number(r.amount),currency:r.currency,payment_id:r.payment_id,saga:{state:s?.state,step:s?.step,last_error:s?.last_error}};}
 private async quote(id:string,days:number,web?:WebInput){
  const base=process.env.CATALOG_SERVICE_URL;if(!base)throw new ServiceUnavailableException('Catálogo no configurado');
  let response:Response;try{response=await fetch(new URL('/api/v2/vehicles/'+id,base),{signal:AbortSignal.timeout(3000),redirect:'error'});}catch{throw new ServiceUnavailableException('Catálogo no disponible');}
  if(response.status===404)throw new NotFoundException('Vehículo no encontrado');
  if(!response.ok)throw new ServiceUnavailableException('Catálogo no disponible');
  const v=await response.json() as {id?:string;active?:boolean;status?:string;pricePerDay?:number;depotId?:number;supplierId?:number;brand?:string;model?:string};
  if(v.id!==id||v.active!==true||!['AVAILABLE','RESERVED'].includes(v.status??''))throw new ConflictException('Vehículo no reservable');
  const price=v.pricePerDay;if(typeof price!=='number'||!Number.isFinite(price)||price<=0||price>10000)throw new ServiceUnavailableException('Precio inválido en catálogo');
  const amount=Math.round(price*100)*days/100;
  if(amount>10000000)throw new BadRequestException('Importe fuera de rango');
  let route:Row|null=null;
  if(web){
   const depotId=web.pickupDepotId??v.depotId;
   if(!Number.isSafeInteger(depotId)||!Number.isSafeInteger(v.supplierId))throw new ConflictException('Vehículo sin logística configurada');
   const base=process.env.BRANCHES_SERVICE_URL;if(!base)throw new ServiceUnavailableException('Sucursales no configuradas');
   const read=async(path:string)=>{let r:Response;try{r=await fetch(new URL(path,base),{signal:AbortSignal.timeout(3000),redirect:'error'});}catch{throw new ServiceUnavailableException('Sucursales no disponibles');}if(r.status===404)throw new BadRequestException('Lugar de recogida inexistente');if(!r.ok)throw new ServiceUnavailableException('Sucursales no disponibles');return await r.json() as Row;};
   const depot=await read('/api/v2/depots/'+depotId);
   if(depot.active!==true||depot.supplierId!==v.supplierId||typeof depot.locationId!=='string')throw new BadRequestException('Lugar de recogida no disponible');
   const location=await read('/api/v2/locations/'+encodeURIComponent(depot.locationId));
   if(location.active!==true)throw new BadRequestException('Lugar de recogida no disponible');
   route={pickup:{depotId,name:depot.name,locationId:depot.locationId,locationName:location.name},dropoff:web.dropoffLocation??location.name};
  }
  return {amount,route,snapshot:{id:v.id,brand:v.brand,model:v.model,pricePerDay:price}};
 }
 async request(input:Omit<RequestReservation,'client_id'>&{client_id:string|null},key?:string,web?:WebInput){
  if(!key||!keyPattern.test(key))throw new BadRequestException('Idempotency-Key UUIDv4 requerida');
  const pickup=new Date(input.pickup_at),dropoff=new Date(input.dropoff_at);
  if(!zoned(input.pickup_at)||!zoned(input.dropoff_at)||!Number.isFinite(+pickup)||!Number.isFinite(+dropoff)||pickup>=dropoff)throw new BadRequestException('Período inválido');
  const normalized={vehicle_id:input.vehicle_id,client_id:input.client_id,owner_id:input.owner_id??null,pickup_at:pickup.toISOString(),dropoff_at:dropoff.toISOString()};
  const hash=createHash('sha256').update(JSON.stringify({...normalized,web:web??null})).digest('hex');
  const result=await(await this.database.get()).transaction(async m=>{
   await m.query("SELECT pg_advisory_xact_lock(hashtextextended('reservation-key:'||$1,0))",[key]);
   const [prior]=await m.query<Prior[]>('SELECT request_hash,response FROM reservation_idempotency WHERE idempotency_key=$1',[key]);
   if(prior){if(prior.request_hash!==hash)throw new ConflictException('Idempotency-Key reutilizada con otros datos');return {id:prior.response.reservation_id,idempotent:true};}
   if(pickup<new Date())throw new BadRequestException('Fechas pasadas');
   const quote=await this.quote(input.vehicle_id,Math.ceil((+dropoff-+pickup)/86400000),web);
   const id=randomUUID(),pnr='MDU-'+id.replaceAll('-','').slice(0,12).toUpperCase();
   const [r]=await m.query<Reservation[]>("INSERT INTO reservations(id,pnr,vehicle_id,client_id,pickup_at,dropoff_at,status,correlation_id,amount,owner_id,route,vehicle_snapshot,extras,driver) VALUES($1,$2,$3,$4,$5,$6,'PENDING_AVAILABILITY',$7,$8,$9,$10,$11,$12,$13) RETURNING *",[id,pnr,input.vehicle_id,input.client_id,pickup,dropoff,input.correlation_id,quote.amount,input.owner_id??null,quote.route,quote.snapshot,JSON.stringify(web?.extras??[]),web?.driver??{}]);
   await m.query("INSERT INTO reservation_sagas(id,reservation_id,state,step,correlation_id) VALUES($1,$2,'ACTIVE','AVAILABILITY_RESERVE',$3)",[randomUUID(),id,r.correlation_id]);
   await m.query('INSERT INTO reservation_idempotency(idempotency_key,request_hash,response) VALUES($1,$2,$3)',[key,hash,{reservation_id:id}]);
   await emit(m,r,'reservation.requested.v1',{...normalized,correlation_id:r.correlation_id,reservation_id:id,pnr});
   return {id,idempotent:false};
  });
  return {...await this.get(result.id),idempotent:result.idempotent};
 }
 async owned(id:string,actor:{id:string;role:string}){
  const [r]=await(await this.database.get()).query<Reservation[]>('SELECT * FROM reservations WHERE id=$1',[id]);if(!r)throw new NotFoundException();if(actor.role!=='ADMIN'&&r.owner_id!==actor.id)throw new ForbiddenException();return r;
 }
 async list(actor:{id:string;role:string},all:boolean,q:Row){
  const page=Number(q.page??1),limit=Number(q.limit??20);if(!Number.isSafeInteger(page)||page<1||page>100000||!Number.isInteger(limit)||limit<1||limit>100)throw new BadRequestException('Paginación inválida');
  const vals:unknown[]=[],where:string[]=[];if(!all||actor.role!=='ADMIN'){vals.push(actor.id);where.push('owner_id=
  await(await this.database.get()).transaction(async m=>{
   const [r]=await m.query<Reservation[]>('SELECT * FROM reservations WHERE id=$1 FOR UPDATE',[id]);if(!r)throw new NotFoundException();
   if(['AUTHORIZING','CONFIRMED'].includes(r.status)){if(card&&(r.card_brand!==card.brand||r.card_last4!==card.last4||r.payer_id!==card.payerId))throw new ConflictException('Pago incompatible');return;}
   if(r.status!=='PENDING_PAYMENT')throw new ConflictException('Reserva no pagable');
   if(card)await m.query('UPDATE reservations SET card_brand=$2,card_last4=$3,payer_id=$4 WHERE id=$1',[id,card.brand,card.last4,card.payerId]);
   await m.query('UPDATE reservation_sagas SET payment_key=$2 WHERE reservation_id=$1',[id,randomUUID()]);
   await state(m,id,'AUTHORIZING','PAYMENT_AUTHORIZE','ACTIVE');
   await emit(m,r,'reservation.payment-requested.v1',{reservation_id:id});
  });
  return this.get(id);
 }
 async cancel(id:string){
  await(await this.database.get()).transaction(async m=>{
   const [r]=await m.query<Reservation[]>('SELECT * FROM reservations WHERE id=$1 FOR UPDATE',[id]);if(!r)throw new NotFoundException();
   if(['CANCELLING','REFUNDING','CANCELLED'].includes(r.status))return;
   if(!['PENDING_PAYMENT','CONFIRMED'].includes(r.status))throw new ConflictException('Reserva no cancelable en su estado actual');
   await m.query('UPDATE reservations SET previous_status=$2 WHERE id=$1',[id,r.status]);
   await state(m,id,'CANCELLING','AVAILABILITY_RELEASE','COMPENSATING');
   await emit(m,r,'reservation.cancellation-requested.v1',{reservation_id:id});
  });
  return this.get(id);
 }
}
export function publicView(r:Reservation){
 const v=r.vehicle_snapshot,p=r.route?.pickup as Row|undefined;
 const status=['PENDING_PAYMENT','PENDING_AVAILABILITY','AUTHORIZING'].includes(r.status)?'PENDING':r.status;
 const payment=r.payment_id?{paymentReference:r.payment_reference??r.payment_id,status:r.status==='CANCELLED'?'REFUNDED':'APPROVED',amount:Number(r.amount),brand:r.card_brand,last4:r.card_last4}:null;
 return {id:r.id,locator:r.pnr,status,sagaStatus:r.status,startDate:r.pickup_at,endDate:r.dropoff_at,startsAt:r.pickup_at,endsAt:r.dropoff_at,total:Number(r.amount),totalAmount:Number(r.amount),currency:r.currency,createdAt:r.created_at,updatedAt:r.updated_at,vehicleId:r.vehicle_id,customerId:r.owner_id,vehicle:v?{id:r.vehicle_id,brand:v.brand,model:v.model,name:[v.brand,v.model].filter(Boolean).join(' ')}:null,vehicleName:v?[v.brand,v.model].filter(Boolean).join(' '):null,customer:null,customerName:null,origin:r.client_id?'BOOKING':'WEB',bookingClientId:r.client_id,payment,paymentStatus:payment?.status??null,paymentReference:payment?.paymentReference??null,pickupDepot:p?{id:p.depotId,name:p.name,locationId:p.locationId,location:p.locationName}:null,pickupLocation:p?.locationName??null,route:r.route,extras:r.extras,deliveredAt:null,returnedAt:null,digitalCheckinAt:null,initialMileage:null,finalMileage:null,vehicleMileage:null};
}
@Controller('api/internal/reservations')
export class ReservationsController{
 constructor(private readonly s:ReservationsService){}
 @Get('health') health(){return {status:'ok'};}
 @Get('ready') ready(){return this.s.ready();}
 @Post('request') @UseGuards(InternalGuard) request(@Body() b:RequestReservation,@Headers('idempotency-key') key?:string){return this.s.request(b,key);}
 @Get(':id') @UseGuards(InternalGuard) get(@Param('id',ParseUUIDPipe) id:string){return this.s.get(id);}
 @Post(':id/pay') @UseGuards(InternalGuard) pay(@Param('id',ParseUUIDPipe) id:string){return this.s.pay(id);}
 @Post(':id/cancel') @UseGuards(InternalGuard) cancel(@Param('id',ParseUUIDPipe) id:string){return this.s.cancel(id);}
}
+vals.length);}
  if(actor.role==='ADMIN')for(const [k,col] of [['status','status'],['userId','owner_id'],['vehicleId','vehicle_id']] as const)if(typeof q[k]==='string'){vals.push(q[k]);where.push(k==='status'&&q[k]==='PENDING'?"status IN ('PENDING_PAYMENT','PENDING_AVAILABILITY','AUTHORIZING') AND $"+vals.length+"::text='PENDING'":col+'::text=
  await(await this.database.get()).transaction(async m=>{
   const [r]=await m.query<Reservation[]>('SELECT * FROM reservations WHERE id=$1 FOR UPDATE',[id]);if(!r)throw new NotFoundException();
   if(['AUTHORIZING','CONFIRMED'].includes(r.status))return;
   if(r.status!=='PENDING_PAYMENT')throw new ConflictException('Reserva no pagable');
   await m.query('UPDATE reservation_sagas SET payment_key=$2 WHERE reservation_id=$1',[id,randomUUID()]);
   await state(m,id,'AUTHORIZING','PAYMENT_AUTHORIZE','ACTIVE');
   await emit(m,r,'reservation.payment-requested.v1',{reservation_id:id});
  });
  return this.get(id);
 }
 async cancel(id:string){
  await(await this.database.get()).transaction(async m=>{
   const [r]=await m.query<Reservation[]>('SELECT * FROM reservations WHERE id=$1 FOR UPDATE',[id]);if(!r)throw new NotFoundException();
   if(['CANCELLING','REFUNDING','CANCELLED'].includes(r.status))return;
   if(!['PENDING_PAYMENT','CONFIRMED'].includes(r.status))throw new ConflictException('Reserva no cancelable en su estado actual');
   await m.query('UPDATE reservations SET previous_status=$2 WHERE id=$1',[id,r.status]);
   await state(m,id,'CANCELLING','AVAILABILITY_RELEASE','COMPENSATING');
   await emit(m,r,'reservation.cancellation-requested.v1',{reservation_id:id});
  });
  return this.get(id);
 }
}
@Controller('api/internal/reservations')
export class ReservationsController{
 constructor(private readonly s:ReservationsService){}
 @Get('health') health(){return {status:'ok'};}
 @Get('ready') ready(){return this.s.ready();}
 @Post('request') @UseGuards(InternalGuard) request(@Body() b:RequestReservation,@Headers('idempotency-key') key?:string){return this.s.request(b,key);}
 @Get(':id') @UseGuards(InternalGuard) get(@Param('id',ParseUUIDPipe) id:string){return this.s.get(id);}
 @Post(':id/pay') @UseGuards(InternalGuard) pay(@Param('id',ParseUUIDPipe) id:string){return this.s.pay(id);}
 @Post(':id/cancel') @UseGuards(InternalGuard) cancel(@Param('id',ParseUUIDPipe) id:string){return this.s.cancel(id);}
}
+vals.length);}
  if(typeof q.search==='string'&&q.search.trim()){vals.push('%'+q.search.trim()+'%');where.push(`(id::text ILIKE ${vals.length} OR pnr ILIKE ${vals.length} OR concat(vehicle_snapshot->>'brand',' ',vehicle_snapshot->>'model') ILIKE ${vals.length})`);}
  const clause=where.length?' WHERE '+where.join(' AND '):'',db=await this.database.get();
  const [count]=await db.query<Array<{n:string}>>('SELECT count(*) n FROM reservations'+clause,vals);
  const data=await db.query<Reservation[]>(`SELECT * FROM reservations${clause} ORDER BY created_at DESC,id LIMIT ${vals.length+1} OFFSET ${vals.length+2}`,[...vals,limit,(page-1)*limit]);
  return {data:data.map(publicView),total:Number(count.n),page,limit};
 }
 async wait(id:string,actor:{id:string;role:string},pending:string[],key?:string){
  const deadline=Date.now()+8000;
  do{const r=await this.owned(id,actor);if(!pending.includes(r.status))return r;await new Promise(resolve=>setTimeout(resolve,200));}while(Date.now()<deadline);
  throw new ServiceUnavailableException({message:'Operación en curso; consultar reserva antes de reintentar',reservationId:id,idempotencyKey:key});
 }
 async pay(id:string,card?:{brand:string;last4:string;payerId:string}){
  await(await this.database.get()).transaction(async m=>{
   const [r]=await m.query<Reservation[]>('SELECT * FROM reservations WHERE id=$1 FOR UPDATE',[id]);if(!r)throw new NotFoundException();
   if(['AUTHORIZING','CONFIRMED'].includes(r.status))return;
   if(r.status!=='PENDING_PAYMENT')throw new ConflictException('Reserva no pagable');
   await m.query('UPDATE reservation_sagas SET payment_key=$2 WHERE reservation_id=$1',[id,randomUUID()]);
   await state(m,id,'AUTHORIZING','PAYMENT_AUTHORIZE','ACTIVE');
   await emit(m,r,'reservation.payment-requested.v1',{reservation_id:id});
  });
  return this.get(id);
 }
 async cancel(id:string){
  await(await this.database.get()).transaction(async m=>{
   const [r]=await m.query<Reservation[]>('SELECT * FROM reservations WHERE id=$1 FOR UPDATE',[id]);if(!r)throw new NotFoundException();
   if(['CANCELLING','REFUNDING','CANCELLED'].includes(r.status))return;
   if(!['PENDING_PAYMENT','CONFIRMED'].includes(r.status))throw new ConflictException('Reserva no cancelable en su estado actual');
   await m.query('UPDATE reservations SET previous_status=$2 WHERE id=$1',[id,r.status]);
   await state(m,id,'CANCELLING','AVAILABILITY_RELEASE','COMPENSATING');
   await emit(m,r,'reservation.cancellation-requested.v1',{reservation_id:id});
  });
  return this.get(id);
 }
}
@Controller('api/internal/reservations')
export class ReservationsController{
 constructor(private readonly s:ReservationsService){}
 @Get('health') health(){return {status:'ok'};}
 @Get('ready') ready(){return this.s.ready();}
 @Post('request') @UseGuards(InternalGuard) request(@Body() b:RequestReservation,@Headers('idempotency-key') key?:string){return this.s.request(b,key);}
 @Get(':id') @UseGuards(InternalGuard) get(@Param('id',ParseUUIDPipe) id:string){return this.s.get(id);}
 @Post(':id/pay') @UseGuards(InternalGuard) pay(@Param('id',ParseUUIDPipe) id:string){return this.s.pay(id);}
 @Post(':id/cancel') @UseGuards(InternalGuard) cancel(@Param('id',ParseUUIDPipe) id:string){return this.s.cancel(id);}
}
