// OpenTelemetry bootstrap. Loaded before application modules.
if(process.env.OTEL_SDK_DISABLED!=='true'&&process.env.OTEL_EXPORTER_OTLP_ENDPOINT){
 const {NodeSDK}=require('@opentelemetry/sdk-node');
 const {getNodeAutoInstrumentations}=require('@opentelemetry/auto-instrumentations-node');
 const {metrics}=require('@opentelemetry/api');
 const meter=metrics.getMeter('maneja.runtime');
 const requests=meter.createCounter('maneja.http.requests');
 const service=process.env.OTEL_SERVICE_NAME||'unknown-service';
 let pending=0;
 function log(record){
  const entry={timestamp:new Date().toISOString(),service,...record};
  process.stdout.write(JSON.stringify(entry)+'\n');
  if(!process.env.MANEJA_LOGSTASH_URL||pending>=32)return;
  pending++;
  fetch(process.env.MANEJA_LOGSTASH_URL,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(entry),signal:AbortSignal.timeout(1500),redirect:'error'}).then(r=>r.body?.cancel()).catch(()=>{}).finally(()=>pending--);
 }
 const sdk=new NodeSDK({instrumentations:[getNodeAutoInstrumentations({
  '@opentelemetry/instrumentation-fs':{enabled:false},
  '@opentelemetry/instrumentation-amqplib':{enabled:false},
  '@opentelemetry/instrumentation-pg':{enhancedDatabaseReporting:false},
  '@opentelemetry/instrumentation-http':{
   ignoreIncomingRequestHook:req=>String(req.url||'').startsWith('/health/')||String(req.url||'').endsWith('/ready')||String(req.url||'').endsWith('/health'),
   applyCustomAttributesOnSpan:(span,req,res)=>{
    if(!res||typeof res.statusCode!=='number'||typeof res.writeHead!=='function')return;
    const method=String(req?.method||'OTHER').toUpperCase();
    requests.add(1,{method,status:String(res.statusCode)});
    const sc=span.spanContext();
    log({kind:'http_access',method,status:res.statusCode,trace_id:sc.traceId,span_id:sc.spanId});
   }
  },
  '@opentelemetry/instrumentation-undici':{ignoreRequestHook:req=>String(req.origin||'')===new URL(process.env.MANEJA_LOGSTASH_URL||'http://logstash:8080').origin}
 })]});
 sdk.start();
 for(const sig of ['SIGTERM','SIGINT'])process.once(sig,()=>{void sdk.shutdown().catch(()=>{});});
}
