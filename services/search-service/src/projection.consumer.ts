import {messageSpan} from './trace-context.js';
import {Injectable,Logger,OnApplicationBootstrap,OnApplicationShutdown} from '@nestjs/common';
import {connect,type ChannelModel,type Channel,type ConsumeMessage} from 'amqplib';
import {Database} from './db.js';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Row=Record<string,unknown>;
const isUuid=(v:unknown):v is string=>typeof v==='string'&&uuid.test(v);
const isVersion=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=1;
const isRow=(v:unknown):v is Row=>!!v&&typeof v==='object'&&!Array.isArray(v);
@Injectable()
export class ProjectionConsumer implements OnApplicationBootstrap,OnApplicationShutdown{
 private readonly log=new Logger(ProjectionConsumer.name);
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
   await ch.assertQueue('search.projection.dlq',{durable:true});for(const key of ['catalog.vehicle-changed.v1','catalog.reference-changed.v1','listing.changed.v1'])await ch.bindQueue('search.projection.dlq','maneja.dlx',key);
   await ch.assertQueue('search.projection.v1',{durable:true,arguments:{'x-dead-letter-exchange':'maneja.dlx'}});
   for(const key of ['catalog.vehicle-changed.v1','catalog.reference-changed.v1','listing.changed.v1'])await ch.bindQueue('search.projection.v1','maneja.domain.events',key);
   await ch.prefetch(1);
   await ch.consume('search.projection.v1',raw=>{if(raw)void this.handle(ch,raw);},{noAck:false});this.ch=ch;
  }catch(e){this.log.error(e instanceof Error?e.message:'Consumer unavailable');await this.conn?.close().catch(()=>{});this.conn=undefined;this.ch=undefined;}
  finally{this.opening=false;}
 }
 private async handle(ch:Channel,raw:ConsumeMessage){
  try{await messageSpan('process',raw.fields.routingKey,raw.properties.headers?.traceparent,()=>this.apply(JSON.parse(raw.content.toString('utf8'))));ch.ack(raw);}
  catch(e){this.log.error(e instanceof Error?e.message:'Projection failed');try{ch.nack(raw,false,false);}catch{/* connection closed: broker requeues unacked */}}
 }
 async apply(e:unknown){
  if(!isRow(e)||!isUuid(e.event_id)||e.schema_version!==1||!isRow(e.data)||typeof e.occurred_at!=='string'||!Number.isFinite(Date.parse(e.occurred_at)))throw new Error('Invalid event envelope');
  const d=e.data,type=e.event_type;
  await(await this.d.db()).transaction(async m=>{
   const added=await m.query<Array<{event_id:string}>>('INSERT INTO search_inbox(event_id) VALUES($1) ON CONFLICT DO NOTHING RETURNING event_id',[e.event_id]);if(!added.length)return;
   if(type==='catalog.vehicle-changed.v1'&&e.producer==='catalog-service'){
    if(!isUuid(d.vehicle_id)||!isVersion(d.version)||!isRow(d.record)||d.record.id!==d.vehicle_id)throw new Error('Invalid vehicle event');
    await m.query('INSERT INTO vehicle_projection(vehicle_id,version,record) VALUES($1,$2,$3) ON CONFLICT(vehicle_id) DO UPDATE SET version=excluded.version,record=excluded.record WHERE vehicle_projection.version<excluded.version',[d.vehicle_id,d.version,d.record]);
   }else if(type==='listing.changed.v1'&&e.producer==='listings-service'){
    if(!isUuid(d.vehicle_id)||!isUuid(d.listing_id)||!isVersion(d.version)||typeof d.visible!=='boolean'||typeof d.price!=='number'||!Number.isFinite(d.price)||d.price<=0||d.currency!=='USD')throw new Error('Invalid listing event');
    await m.query('INSERT INTO listing_projection(vehicle_id,listing_id,version,visible,price,currency) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(vehicle_id) DO UPDATE SET listing_id=excluded.listing_id,version=excluded.version,visible=excluded.visible,price=excluded.price,currency=excluded.currency WHERE listing_projection.version<excluded.version',[d.vehicle_id,d.listing_id,d.version,d.visible,d.price,d.currency]);
   }else if(type==='catalog.reference-changed.v1'&&e.producer==='catalog-service'){
    if(typeof d.resource!=='string'||!['brands','vehicle-models','categories'].includes(d.resource)||!isRow(d.record)||!isUuid(d.record.id))throw new Error('Invalid reference event');
    await m.query('INSERT INTO reference_projection(resource,reference_id,record,occurred_at) VALUES($1,$2,$3,$4) ON CONFLICT(resource,reference_id) DO UPDATE SET record=excluded.record,occurred_at=excluded.occurred_at WHERE reference_projection.occurred_at<=excluded.occurred_at',[d.resource,d.record.id,d.record,e.occurred_at]);
   }else throw new Error('Unexpected event');
  });
 }
}
