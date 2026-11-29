import {messageSpan} from './trace-context.js';
import {Injectable,Logger,OnApplicationBootstrap,OnApplicationShutdown} from '@nestjs/common';
import {connect,type ChannelModel,type Channel,type ConsumeMessage} from 'amqplib';
import {Database} from './db.js';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Row=Record<string,unknown>;
const isUuid=(v:unknown):v is string=>typeof v==='string'&&uuid.test(v);
const isRow=(v:unknown):v is Row=>!!v&&typeof v==='object'&&!Array.isArray(v);
@Injectable()
export class LifecycleConsumer implements OnApplicationBootstrap,OnApplicationShutdown{
 private readonly log=new Logger(LifecycleConsumer.name);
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
   await ch.assertQueue('notifications.lifecycle.dlq',{durable:true});for(const key of ["reservation.confirmed.v1","reservation.cancelled.v1","reservation.rejected.v1"])await ch.bindQueue('notifications.lifecycle.dlq','maneja.dlx',key);
   await ch.assertQueue('notifications.lifecycle.v1',{durable:true,arguments:{'x-queue-type':'quorum','x-delivery-limit':20,'x-dead-letter-exchange':'maneja.dlx'}});
   for(const key of ["reservation.confirmed.v1","reservation.cancelled.v1","reservation.rejected.v1"])await ch.bindQueue('notifications.lifecycle.v1','maneja.domain.events',key);
   await ch.prefetch(1);
   await ch.consume('notifications.lifecycle.v1',raw=>{if(raw)void this.handle(ch,raw);},{noAck:false});this.ch=ch;
  }catch(e){this.log.error(e instanceof Error?e.message:'Consumer unavailable');await this.conn?.close().catch(()=>{});this.conn=undefined;this.ch=undefined;}
  finally{this.opening=false;}
 }
 private async handle(ch:Channel,raw:ConsumeMessage){
  try{await messageSpan('process',raw.fields.routingKey,raw.properties.headers?.traceparent,()=>this.apply(JSON.parse(raw.content.toString('utf8'))));ch.ack(raw);}
  catch(e){this.log.error(e instanceof Error?e.message:'Projection failed');await new Promise(r=>setTimeout(r,1500));try{ch.nack(raw,false,true);}catch{/* connection closed: broker requeues unacked */}}
 }
 async apply(e:unknown){
  if(!isRow(e)||!isUuid(e.event_id)||e.schema_version!==1||e.producer!=='reservations-service'||typeof e.event_type!=='string'||!["reservation.confirmed.v1","reservation.cancelled.v1","reservation.rejected.v1"].includes(e.event_type)||!isRow(e.data)||!isUuid(e.data.reservation_id))throw new Error('Invalid lifecycle event');
  const data=e.data;
  await(await this.d.db()).transaction(async m=>{
   const added=await m.query<Row[]>('INSERT INTO notification_inbox(event_id) VALUES($1) ON CONFLICT DO NOTHING RETURNING event_id',[e.event_id]);if(!added.length)return;
   await m.query('INSERT INTO reservation_notifications(event_id,reservation_id,event_type,payload) VALUES($1,$2,$3,$4)',[e.event_id,data.reservation_id,e.event_type,{pnr:data.pnr,reason:data.reason,refunded:data.refunded}]);
  });
 }
}
