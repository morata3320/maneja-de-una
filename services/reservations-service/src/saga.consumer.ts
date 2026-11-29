import {messageSpan} from './trace-context.js';
import {Injectable,Logger,OnApplicationBootstrap,OnApplicationShutdown} from '@nestjs/common';
import {connect,type ChannelModel,type Channel,type ConsumeMessage} from 'amqplib';
import {randomUUID} from 'node:crypto';
import {Database,emit,state,type Reservation,type Saga} from './service.js';
type Row=Record<string,unknown>;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const keys=['reservation.requested.v1','reservation.payment-requested.v1','reservation.cancellation-requested.v1','reservation.refund-requested.v1'];
class InvalidEvent extends Error {}
class RemoteError extends Error {constructor(readonly status:number){super('Remote service status '+status);}}
@Injectable()
export class SagaConsumer implements OnApplicationBootstrap,OnApplicationShutdown{
 private readonly log=new Logger(SagaConsumer.name);
 private conn?:ChannelModel;private ch?:Channel;private timer?:NodeJS.Timeout;private stopping=false;private opening=false;
 constructor(private readonly d:Database){}
 onApplicationBootstrap(){if(process.env.RABBITMQ_ENABLED==='true'){this.timer=setInterval(()=>void this.open(),2000).unref();void this.open();}}
 async onApplicationShutdown(){this.stopping=true;if(this.timer)clearInterval(this.timer);await this.ch?.close().catch(()=>{});await this.conn?.close().catch(()=>{});}
 private async open(){
  if(this.stopping||this.opening||this.ch)return;this.opening=true;
  try{
   const url=process.env.RABBITMQ_URL;if(!url||(process.env.NODE_ENV==='production'&&!url.startsWith('amqps:')))throw new Error('RabbitMQ URL invalid');
   const conn=await connect(url,{timeout:5000});this.conn=conn;conn.on('error',()=>{});conn.on('close',()=>{if(this.conn===conn){this.conn=undefined;this.ch=undefined;}});
   const ch=await conn.createChannel();ch.on('error',()=>{});ch.on('close',()=>{if(this.ch===ch){this.ch=undefined;void conn.close().catch(()=>{});}});
   await ch.assertExchange('maneja.domain.events','topic',{durable:true});
   await ch.assertExchange('maneja.dlx','topic',{durable:true});
   await ch.assertQueue('reservations.saga.dlq',{durable:true});
   for(const key of keys)await ch.bindQueue('reservations.saga.dlq','maneja.dlx',key);
   await ch.assertQueue('reservations.saga.v1',{durable:true,arguments:{'x-queue-type':'quorum','x-delivery-limit':20,'x-dead-letter-exchange':'maneja.dlx'}});
   for(const key of keys)await ch.bindQueue('reservations.saga.v1','maneja.domain.events',key);
   await ch.prefetch(1);
   await ch.consume('reservations.saga.v1',raw=>{if(raw)void this.handle(ch,raw);},{noAck:false});this.ch=ch;
  }catch(e){this.log.error(e instanceof Error?e.message:'Saga unavailable');await this.conn?.close().catch(()=>{});this.conn=undefined;this.ch=undefined;}
  finally{this.opening=false;}
 }
 private async handle(ch:Channel,raw:ConsumeMessage){
  try{
   let e:Row;try{e=JSON.parse(raw.content.toString('utf8'));}catch{throw new InvalidEvent('Invalid JSON');}
   await messageSpan('process',raw.fields.routingKey,raw.properties.headers?.traceparent,()=>this.apply(e));ch.ack(raw);
  }catch(e){
   this.log.error(e instanceof Error?e.message:'Saga failed');
   if(!(e instanceof InvalidEvent))await new Promise(r=>setTimeout(r,1500));
   try{ch.nack(raw,false,!(e instanceof InvalidEvent));}catch{/* broker requeues unacked */}
  }
 }
 private async call(domain:'availability'|'payments',path:string,body:Row,key?:string,correlation?:string):Promise<Row>{
  const base=process.env[domain==='availability'?'AVAILABILITY_SERVICE_URL':'PAYMENTS_SERVICE_URL'];
  const secret=process.env.INTERNAL_SERVICE_KEY;
  if(!base||!secret)throw new Error('Internal service not configured');
  const response=await fetch(new URL('/api/internal/'+domain+'/'+path,base),{method:'POST',headers:{'content-type':'application/json','x-internal-service-key':secret,...(key?{'idempotency-key':key}:{}),...(correlation?{'x-correlation-id':correlation}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(5000),redirect:'error'});
  if(!response.ok)throw new RemoteError(response.status);
  const result=await response.json() as Row;if(!result||typeof result!=='object')throw new Error('Invalid remote response');return result;
 }
 async apply(e:Row){
  if(!e||typeof e.event_id!=='string'||!uuid.test(e.event_id)||e.schema_version!==1||e.producer!=='reservations-service'||typeof e.event_type!=='string'||!keys.includes(e.event_type)||!e.data||typeof e.data!=='object')throw new InvalidEvent('Invalid saga envelope');
  const payload=e.data as Row,id=payload.reservation_id,type=e.event_type;
  if(typeof id!=='string'||!uuid.test(id))throw new InvalidEvent('Invalid reservation id');
  const db=await this.d.get();
  await db.transaction(async m=>{
   const added=await m.query<Row[]>('INSERT INTO reservation_inbox(event_id) VALUES($1) ON CONFLICT DO NOTHING RETURNING event_id',[e.event_id]);if(!added.length)return;
   const [r]=await m.query<Reservation[]>('SELECT * FROM reservations WHERE id=$1 FOR UPDATE',[id]);if(!r)throw new InvalidEvent('Unknown reservation');
   const [s]=await m.query<Saga[]>('SELECT * FROM reservation_sagas WHERE reservation_id=$1 FOR UPDATE',[id]);if(!s)throw new InvalidEvent('Unknown saga');
   const basic={reservation_id:id,pnr:r.pnr,vehicle_id:r.vehicle_id,client_id:r.client_id,owner_id:r.owner_id,pickup_at:r.pickup_at,dropoff_at:r.dropoff_at};
   if(type==='reservation.requested.v1'&&r.status==='PENDING_AVAILABILITY'){
    try{
     const result=await this.call('availability','reserve',{reservation_id:id,vehicle_id:r.vehicle_id,starts_at:r.pickup_at,ends_at:r.dropoff_at},undefined,r.correlation_id);
     if(result.reserved!==true)throw new Error('Invalid availability acknowledgement');
    }catch(e){
     if(e instanceof RemoteError&&e.status===409){await state(m,id,'REJECTED','AVAILABILITY_REJECTED','FAILED','Vehículo no disponible');await emit(m,r,'reservation.rejected.v1',{...basic,reason:'AVAILABILITY_CONFLICT'});return;}
     throw e;
    }
    await state(m,id,'PENDING_PAYMENT','WAIT_PAYMENT','ACTIVE');await emit(m,r,'reservation.inventory-reserved.v1',basic);
   }else if(type==='reservation.payment-requested.v1'&&r.status==='AUTHORIZING'){
    if(!s.payment_key||!r.amount)throw new InvalidEvent('Missing payment intent');
    let result:Row;
    try{result=await this.call('payments','authorize',{reservation_id:id,amount:Number(r.amount),currency:r.currency,...(r.payer_id?{payer_id:r.payer_id,card_brand:r.card_brand,card_last4:r.card_last4}:{})},s.payment_key,r.correlation_id);}
    catch(e){
      // A definitive validation rejection means no authorization was made. Ambiguous
      // failures/timeouts must retry the same key; never release on an unknown outcome.
      if(e instanceof RemoteError&&e.status===400){
        await m.query("UPDATE reservations SET previous_status='PENDING_PAYMENT' WHERE id=$1",[id]);
        await state(m,id,'CANCELLING','AVAILABILITY_RELEASE','COMPENSATING','Pago rechazado');
        await emit(m,r,'reservation.cancellation-requested.v1',{reservation_id:id});return;
      }
      throw e;
    }
    if(result.status!=='AUTHORIZED'||result.reservation_id!==id||result.simulated!==true||typeof result.payment_id!=='string'||!uuid.test(result.payment_id))throw new Error('Invalid payment acknowledgement');
    await m.query('UPDATE reservations SET payment_id=$2,payment_reference=$3 WHERE id=$1',[id,result.payment_id,typeof result.payment_reference==='string'?result.payment_reference:null]);
    await state(m,id,'CONFIRMED','DONE','COMPLETED');await emit(m,r,'reservation.confirmed.v1',{...basic,payment_id:result.payment_id});
   }else if(type==='reservation.cancellation-requested.v1'&&r.status==='CANCELLING'){
    try{const result=await this.call('availability','release',{reservation_id:id},undefined,r.correlation_id);if(result.released!==true)throw new Error('Invalid release acknowledgement');}
    catch(e){if(e instanceof RemoteError&&e.status===409){const previous=r.previous_status==='CONFIRMED'?'CONFIRMED':'PENDING_PAYMENT';await state(m,id,previous,'CANCEL_REJECTED',previous==='CONFIRMED'?'COMPLETED':'ACTIVE','Inventario no liberable');return;}throw e;}
    if(r.payment_id){await m.query('UPDATE reservation_sagas SET refund_key=$2 WHERE reservation_id=$1',[id,randomUUID()]);await state(m,id,'REFUNDING','PAYMENT_REFUND','COMPENSATING');await emit(m,r,'reservation.refund-requested.v1',{reservation_id:id});}
    else{await state(m,id,'CANCELLED','DONE','COMPENSATED');await emit(m,r,'reservation.cancelled.v1',{...basic,refunded:false});}
   }else if(type==='reservation.refund-requested.v1'&&r.status==='REFUNDING'){
    if(!s.refund_key||!r.payment_id)throw new InvalidEvent('Missing refund intent');
    const result=await this.call('payments','refund',{reservation_id:id},s.refund_key,r.correlation_id);
    if(result.status!=='REFUNDED'||result.reservation_id!==id||result.payment_id!==r.payment_id||result.simulated!==true)throw new Error('Invalid refund acknowledgement');
    await state(m,id,'CANCELLED','DONE','COMPENSATED');await emit(m,r,'reservation.cancelled.v1',{...basic,refunded:true});
   }
  });
 }
}
