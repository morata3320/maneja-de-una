import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import 'reflect-metadata';
import {DataSource} from 'typeorm';
import {BookingCheckinClient} from './dist/booking-checkin.client.js';
const id=randomUUID(),key=process.env.INTERNAL_SERVICE_KEY;
const payload={order_id:id,client_id:randomUUID(),correlation_id:randomUUID(),booking_code:'CI-'+id,staff_user:'CI-STAFF',fecha_checkin:'2031-01-01T12:00:00Z',licencia_conducir:'CI-LICENSE',km_salida:123};
async function post(b,auth=true){const r=await fetch('http://127.0.0.1:3112/api/internal/notifications/checkin',{method:'POST',headers:{'content-type':'application/json',...(auth?{'x-internal-service-key':key}:{})},body:JSON.stringify(b)});return {status:r.status,body:await r.json()};}
assert.equal((await post(payload,false)).status,401);
const a=await post(payload);assert.equal(a.status,201);assert.equal(a.body.acknowledged,false);
assert.equal((await post(payload)).body.attempts,0);
assert.equal((await post({...payload,km_salida:124})).status,409);
const db=new DataSource({type:'postgres',url:process.env.DATABASE_URL});
await db.initialize();
try{
 let types=[];
 for(let i=0;i<30;i++){
  types=(await db.query('SELECT DISTINCT event_type FROM reservation_notifications')).map(r=>r.event_type);
  if(['reservation.confirmed.v1','reservation.cancelled.v1','reservation.rejected.v1'].every(t=>types.includes(t)))break;
  await new Promise(r=>setTimeout(r,1000));
 }
 for(const t of ['reservation.confirmed.v1','reservation.cancelled.v1','reservation.rejected.v1'])assert.ok(types.includes(t),'Missing persisted lifecycle '+t);
 const [{n}]=await db.query('SELECT count(*)::int AS n FROM reservation_notifications n LEFT JOIN notification_inbox i USING(event_id) WHERE i.event_id IS NULL');
 assert.equal(n,0);
}finally{await db.destroy();}
// Test only the exact outbound adapter using an in-process fake transport. No network call to Booking.
process.env.BOOKING_CHECKIN_ENABLED='true';process.env.BOOKING_CHECKIN_API_KEY='ci-only-key';
process.env.BOOKING_CHECKIN_ENDPOINT_VERSION='v3';process.env.BOOKING_CHECKIN_BASE_URL='https://booking.example.test/api/v3';
let captured;globalThis.fetch=async (url,options)=>{captured={url:String(url),options};return new Response(JSON.stringify({acknowledged:true,status:'CONFIRMADO_ASISTIDO',voucher:{code:'CI'}}),{status:200});};
const client=new BookingCheckinClient();
const ack=await client.notify(payload,payload.correlation_id);
assert.equal(ack.voucher.code,'CI');assert.equal(captured.url,'https://booking.example.test/api/v3/reservas/'+payload.booking_code+'/checkin');
assert.equal(captured.options.headers['Idempotency-Key'],'mdu-checkin-'+payload.booking_code);
assert.deepEqual(JSON.parse(captured.options.body),{staff_user:payload.staff_user,fecha_checkin:payload.fecha_checkin});
globalThis.fetch=async()=>new Response(JSON.stringify({acknowledged:true,status:'WRONG'}),{status:200});
await assert.rejects(()=>client.notify(payload,payload.correlation_id),/INVALID_ACK/);
console.log('Notification persistence and Booking adapter ACK contract passed (mock transport).');
