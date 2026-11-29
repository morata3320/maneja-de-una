import {context,propagation,trace,ROOT_CONTEXT,SpanKind,SpanStatusCode} from '@opentelemetry/api';
const tracer=trace.getTracer('maneja.messaging');
const valid=(value:unknown):value is string=>typeof value==='string'&&/^00-[0-9a-f]{32}-[0-9a-f]{16}-[0-9a-f]{2}$/.test(value);
export function captureTrace(fallback?:string|null):string|null{
 const carrier:Record<string,string>={};propagation.inject(context.active(),carrier);
 return valid(carrier.traceparent)?carrier.traceparent:valid(fallback)?fallback:null;
}
export async function messageSpan<T>(kind:'publish'|'process',event:string,parent:unknown,work:(headers:Record<string,string>)=>Promise<T>):Promise<T>{
 const ctx=valid(parent)?propagation.extract(ROOT_CONTEXT,{traceparent:parent}):ROOT_CONTEXT;
 const safe=/^[a-z][a-z0-9.-]{0,100}$/.test(event)?event:'unknown';
 return tracer.startActiveSpan(safe+' '+kind,{kind:kind==='publish'?SpanKind.PRODUCER:SpanKind.CONSUMER,attributes:{'messaging.system':'rabbitmq','messaging.operation.name':kind,'messaging.destination.name':'maneja.domain.events'}},ctx,async span=>{
  const headers:Record<string,string>={};const tp=captureTrace(valid(parent)?parent:null);if(tp)headers.traceparent=tp;
  try{return await work(headers);}catch(e){span.setStatus({code:SpanStatusCode.ERROR});throw e;}finally{span.end();}
 });
}
