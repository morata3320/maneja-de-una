import {messageSpan} from './trace-context.js';
import {Injectable,Logger,OnApplicationBootstrap,OnApplicationShutdown} from '@nestjs/common';
import {connect,type ChannelModel,type Channel,type ConsumeMessage} from 'amqplib';
import {Database} from './db.js';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Row=Record<string,unknown>;
const isUuid=(v:unknown):v is string=>typeof v==='string'&&uuid.test(v);
const isRow=(v:unknown):v is Row=>!!v&&typeof v==='object'&&!Array.isArray(v);
@Injectable()
export class WebhookConsumer implements OnApplicationBootstrap,OnApplicationShutdown{
 private readonly log=new Logger(WebhookConsumer.name);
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
   await ch.assertQueue('webhooks.lifecycle.dlq',{durable:true});for(const key of ["reservation.confirmed.v1","reservation.cancelled.v1","branch.changed.v1"])await ch.bindQueue('webhooks.lifecycle.dlq','maneja.dlx',key);
   await ch.assertQueue('webhooks.lifecycle.v1',{durable:true,arguments:{'x-queue-type':'quorum','x-delivery-limit':20,'x-dead-letter-exchange':'maneja.dlx'}});
   for(const key of ["reservation.confirmed.v1","reservation.cancelled.v1","branch.changed.v1"])await ch.bindQueue('webhooks.lifecycle.v1','maneja.domain.events',key);
   await ch.prefetch(1);
   await ch.consume('webhooks.lifecycle.v1',raw=>{if(raw)void this.handle(ch,raw);},{noAck:false});this.ch=ch;
  }catch(e){this.log.error(e instanceof Error?e.message:'Consumer unavailable');await this.conn?.close().catch(()=>{});this.conn=undefined;this.ch=undefined;}
  finally{this.opening=false;}
 }
 private async handle(ch:Channel,raw:ConsumeMessage){
  try{await messageSpan('process',raw.fields.routingKey,raw.properties.headers?.traceparent,()=>this.apply(JSON.parse(raw.content.toString('utf8'))));ch.ack(raw);}
  catch(e){this.log.error(e instanceof Error?e.message:'Projection failed');await new Promise(r=>setTimeout(r,1500));try{ch.nack(raw,false,true);}catch{/* connection closed: broker requeues unacked */}}
 }
 async apply(e:unknown){
  if(!isRow(e)||!isUuid(e.event_id)||e.schema_version!==1||typeof e.event_type!=='string'||!["reservation.confirmed.v1","reservation.cancelled.v1","branch.changed.v1"].includes(e.event_type)||!isRow(e.data)||typeof e.occurred_at!=='string'||!Number.isFinite(Date.parse(e.occurred_at)))throw new Error('Invalid webhook event');
  const d=e.data;
  await(await this.d.db()).transaction(async m=>{
   const added=await m.query<Row[]>('INSERT INTO webhook_inbox(event_id) VALUES($1) ON CONFLICT DO NOTHING RETURNING event_id',[e.event_id]);if(!added.length)return;
   let type:string,owner:string|null,resource:string,data:Row;
   if(e.event_type==='branch.changed.v1'){
    if(e.producer!=='branches-service'||!isRow(d.record))throw new Error('Invalid branch event');
    if(d.resource!=='depots')return;
    if(typeof d.record.id!=='number'&&typeof d.record.id!=='string')throw new Error('Invalid depot id');
    type='DEPOT_UPDATE';owner=null;resource=String(d.record.id);data={id:d.record.id,name:d.record.name,active:d.record.active};
   }else{
    if(e.producer!=='reservations-service'||!isUuid(d.reservation_id))throw new Error('Invalid reservation event');
    if(typeof d.owner_id!=='string'||!d.owner_id.trim()||d.owner_id.length>200){await m.query("INSERT INTO webhook_unrouted(event_id,reason) VALUES($1,'OWNER_MISSING')",[e.event_id]);return;}
    type=e.event_type==='reservation.confirmed.v1'?'CAR_ORDER_CONFIRMED':'CAR_ORDER_CANCELLED';owner=d.owner_id;resource=d.reservation_id;data={pnr:d.pnr};
   }
   await m.query('INSERT INTO webhook_outbox(id,owner_id,event_type,resource_id,data,created_at) VALUES($1,$2,$3,$4,$5,$6)',[e.event_id,owner,type,resource,data,e.occurred_at]);
  });
 }
}
