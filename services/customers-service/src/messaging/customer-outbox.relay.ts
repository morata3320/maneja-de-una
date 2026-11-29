import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { connect, type ChannelModel, type ConfirmChannel } from 'amqplib';
import { Database } from '../persistence/database.js';
import {messageSpan} from './trace-context.js';
type EventRow={id:string;event_type:string;payload:unknown;correlation_id:string|null;created_at:Date;attempts:number;traceparent:string|null};
@Injectable()
export class CustomerOutboxRelay implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger=new Logger(CustomerOutboxRelay.name);
  private timer?:NodeJS.Timeout;
  private connection?:ChannelModel;
  private channel?:ConfirmChannel;
  private running?:Promise<void>;
  onApplicationBootstrap(){
    if(process.env.RABBITMQ_ENABLED==='true')this.timer=setInterval(()=>{
      if(!this.running)this.running=this.flush().catch(e=>this.logger.error(e instanceof Error?e.message:'outbox failure')).finally(()=>{this.running=undefined;});
    },1000).unref();
  }
  constructor(private readonly d:Database){}
  async onApplicationShutdown(){
    if(this.timer)clearInterval(this.timer);
    await this.running;
    await this.channel?.close().catch(()=>{});
    await this.connection?.close().catch(()=>{});
  }
  private async open(){
    if(this.channel)return this.channel;
    const url=process.env.RABBITMQ_URL;
    if(!url||(process.env.NODE_ENV==='production'&&!url.startsWith('amqps:')))throw new Error('RabbitMQ URL invalid');
    const conn=await connect(url,{timeout:5000});
    conn.on('error',()=>{});
    conn.on('close',()=>{if(this.connection===conn){this.connection=undefined;this.channel=undefined;}});
    this.connection=conn;
    const ch=await conn.createConfirmChannel();
    ch.on('error',()=>{});
    ch.on('close',()=>{if(this.channel===ch)this.channel=undefined;});
    await ch.assertExchange('maneja.domain.events','topic',{durable:true});
    this.channel=ch;
    return ch;
  }
  private async publish(row:EventRow){
    await messageSpan('publish',row.event_type,row.traceparent,async headers=>{
    const ch=await this.open();
    await new Promise<void>((resolve,reject)=>{
      let returned=false;
      const onReturn=(msg:{properties:{messageId?:string}})=>{if(msg.properties.messageId===row.id)returned=true;};
      const done=(error?:Error|null)=>{clearTimeout(timer);ch.off('return',onReturn);if(error||returned)reject(error??new Error('Unroutable event'));else resolve();};
      const timer=setTimeout(()=>done(new Error('Publish confirmation timeout')),5000);
      ch.on('return',onReturn);
      try{ch.publish('maneja.domain.events',row.event_type,Buffer.from(JSON.stringify({event_id:row.id,event_type:row.event_type,occurred_at:new Date(row.created_at).toISOString(),producer:process.env.SERVICE_NAME??'customers-service',correlation_id:row.correlation_id,causation_id:null,schema_version:1,data:row.payload})),{mandatory:true,persistent:true,contentType:'application/json',messageId:row.id,headers},error=>done(error));}
      catch(e){done(e instanceof Error?e:new Error('Publish failed'));}
    });
    });
  }
  private async flush(){
    const db=await this.d.db();
    await db.transaction(async m=>{
      const rows=await m.query<EventRow[]>('SELECT * FROM outbox_events WHERE published_at IS NULL AND available_at<=now() ORDER BY created_at,id LIMIT 10 FOR UPDATE SKIP LOCKED');
      for(const row of rows){
        try{await this.publish(row);await m.query('UPDATE outbox_events SET published_at=now(),last_error=NULL WHERE id=$1',[row.id]);}
        catch(e){await m.query("UPDATE outbox_events SET attempts=attempts+1,last_error=$2,available_at=now()+LEAST(300,POWER(2,LEAST(attempts+1,8)))*interval '1 second' WHERE id=$1",[row.id,e instanceof Error?e.message.slice(0,300):'Publish failed']);}
      }
    });
  }
}
