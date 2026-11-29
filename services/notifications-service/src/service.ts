import {BadRequestException,Body,ConflictException,Controller,Get,Injectable,Logger,NotFoundException,OnApplicationBootstrap,OnApplicationShutdown,Param,ParseUUIDPipe,Post,UseGuards} from '@nestjs/common';
import {Database} from './db.js';
import {InternalGuard} from './internal.guard.js';
import {BookingCheckinClient,type BookingCheckinPayload} from './booking-checkin.client.js';
type Row=Record<string,unknown>;
type Job={order_id:string;client_id:string;external_order_id:string;payload:BookingCheckinPayload;correlation_id:string;status:string;attempts:number;response_payload:Row|null;last_error:string|null};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const text=(x:unknown,n:number):x is string=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
@Injectable()
export class NotificationService implements OnApplicationBootstrap,OnApplicationShutdown{
 private readonly log=new Logger(NotificationService.name);private timer?:NodeJS.Timeout;private running?:Promise<void>;
 constructor(private readonly d:Database,private readonly client:BookingCheckinClient){}
 onApplicationBootstrap(){if(this.client.isEnabled())this.timer=setInterval(()=>{if(!this.running)this.running=this.tick().catch(e=>this.log.error(e instanceof Error?e.message:'Checkin failed')).finally(()=>{this.running=undefined;});},1000).unref();}
 async onApplicationShutdown(){if(this.timer)clearInterval(this.timer);await this.running;}
 async enqueue(b:Row){
  if(!b||!text(b.order_id,36)||!uuid.test(b.order_id)||!text(b.client_id,36)||!uuid.test(b.client_id)||!text(b.correlation_id,200)||!text(b.booking_code,100)||!text(b.staff_user,100)||!text(b.fecha_checkin,50)||!/(?:Z|[+-]\d{2}:\d{2})$/i.test(b.fecha_checkin)||!Number.isFinite(Date.parse(b.fecha_checkin))||!text(b.licencia_conducir,100)||typeof b.km_salida!=='number'||!Number.isSafeInteger(b.km_salida)||b.km_salida<0||(b.documento_identidad!==undefined&&!text(b.documento_identidad,100)))throw new BadRequestException('Datos de check-in inválidos');
  const p:BookingCheckinPayload={booking_code:b.booking_code,staff_user:b.staff_user,fecha_checkin:new Date(b.fecha_checkin).toISOString(),licencia_conducir:b.licencia_conducir,km_salida:b.km_salida,...(typeof b.documento_identidad==='string'?{documento_identidad:b.documento_identidad}:{})};
  const db=await this.d.db();try{await db.transaction(async m=>{
   await m.query("SELECT pg_advisory_xact_lock(hashtextextended('checkin:'||$1,0))",[b.order_id]);
   const [old]=await m.query<Job[]>('SELECT * FROM booking_checkin_notifications WHERE order_id=$1',[b.order_id]);
   if(old){const prior=old.payload;if(old.client_id!==b.client_id||Object.keys(p).some(k=>prior[k as keyof BookingCheckinPayload]!==p[k as keyof BookingCheckinPayload])||Object.keys(prior).length!==Object.keys(p).length)throw new ConflictException('Check-in incompatible');return;}
   await m.query('INSERT INTO booking_checkin_notifications(order_id,client_id,external_order_id,payload,correlation_id) VALUES($1,$2,$3,$4,$5)',[b.order_id,b.client_id,p.booking_code,p,b.correlation_id]);
  });}catch(e){if((e as {code?:string}).code==='23505')throw new ConflictException('Código de Booking duplicado');throw e;}
  return this.get(b.order_id);
 }
 async get(id:string){const [r]=await(await this.d.db()).query<Job[]>('SELECT * FROM booking_checkin_notifications WHERE order_id=$1',[id]);if(!r)throw new NotFoundException();return {order_id:r.order_id,status:r.status,attempts:r.attempts,acknowledged:r.status==='ACKNOWLEDGED',ack:r.response_payload,last_error:r.last_error};}
 async tick(){
  const db=await this.d.db();
  await db.transaction(async m=>{
   const [r]=await m.query<Job[]>("SELECT * FROM booking_checkin_notifications WHERE status IN ('PENDING','SENDING') AND next_attempt_at<=now() ORDER BY next_attempt_at LIMIT 1 FOR UPDATE SKIP LOCKED");
   if(!r)return;
   try{const ack=await this.client.notify(r.payload,r.correlation_id);await m.query("UPDATE booking_checkin_notifications SET status='ACKNOWLEDGED',attempts=attempts+1,response_payload=$2,acknowledged_at=now(),last_error=NULL,updated_at=now() WHERE order_id=$1",[r.order_id,ack]);}
   catch(e){const delay=Math.min(300,2**Math.min(r.attempts+1,8));await m.query("UPDATE booking_checkin_notifications SET status='PENDING',attempts=attempts+1,last_error=$2,next_attempt_at=now()+$3*interval '1 second',updated_at=now() WHERE order_id=$1",[r.order_id,e instanceof Error?e.message.slice(0,300):'CHECKIN_FAILED',delay]);}
  });
 }
}
@Controller('api/internal/notifications')
@UseGuards(InternalGuard)
export class NotificationController{
 constructor(private readonly s:NotificationService){}
 @Post('checkin') enqueue(@Body() b:Row){return this.s.enqueue(b);}
 @Get('checkin/:id') get(@Param('id',ParseUUIDPipe) id:string){return this.s.get(id);}
}
