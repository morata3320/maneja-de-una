import {BadRequestException} from '@nestjs/common';
import {Server,ServerCredentials,loadPackageDefinition,status,type ServiceClientConstructor,type sendUnaryData,type ServerUnaryCall,type ServiceError} from '@grpc/grpc-js';
import {loadSync} from '@grpc/proto-loader';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {timingSafeEqual} from 'node:crypto';
import type {AvailabilityService} from './service.js';
type Input={vehicle_id:string;starts_at:string;ends_at:string};
type Result={blocked:boolean;checked_at:string};
function credentials(){
 if(process.env.GRPC_TLS==='true')return ServerCredentials.createSsl(readFileSync(process.env.GRPC_CA_FILE!),[{private_key:readFileSync(process.env.GRPC_KEY_FILE!),cert_chain:readFileSync(process.env.GRPC_CERT_FILE!)}],true);
 if(process.env.NODE_ENV==='production')throw new Error('gRPC mTLS required');
 return ServerCredentials.createInsecure();
}
function failure(code:number,message:string):ServiceError{return Object.assign(new Error(message),{code,details:message}) as ServiceError;}
function authenticated(call:ServerUnaryCall<Input,Result>){
 const key=process.env.INTERNAL_SERVICE_KEY,values=call.metadata.get('x-internal-service-key');
 if(!key||key.length<32||values.length!==1||typeof values[0]!=='string')return false;
 const a=Buffer.from(key),b=Buffer.from(values[0]);return a.length===b.length&&timingSafeEqual(a,b);
}
export async function startGrpc(service:AvailabilityService){
 const definition=loadPackageDefinition(loadSync(resolve('contracts/inventory.v1.proto'),{keepCase:true,defaults:true}));
 const root=definition.maneja as unknown as {inventory:{v1:{InventoryService:ServiceClientConstructor}}};
 const server=new Server({'grpc.max_receive_message_length':16384,'grpc.max_send_message_length':16384});
 server.addService(root.inventory.v1.InventoryService.service,{
  checkInterval:(call:ServerUnaryCall<Input,Result>,callback:sendUnaryData<Result>)=>{
   if(!authenticated(call)){callback(failure(status.UNAUTHENTICATED,'Invalid service identity'));return;}
   void service.checkInterval(call.request).then(result=>callback(null,result)).catch(error=>callback(failure(error instanceof BadRequestException?status.INVALID_ARGUMENT:status.INTERNAL,error instanceof BadRequestException?'Invalid interval':'Inventory query failed')));
  }
 });
 await new Promise<void>((ok,fail)=>server.bindAsync('0.0.0.0:'+Number(process.env.GRPC_PORT??50051),credentials(),error=>error?fail(error):ok()));
 return server;
}
