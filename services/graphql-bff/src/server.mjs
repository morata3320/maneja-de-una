import http from 'node:http';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {buildSchema,parse,validate,execute,getOperationAST,GraphQLError,Kind} from 'graphql';
const schema=buildSchema(readFileSync('contracts/schema.graphql','utf8'));
const secret=process.env.INTERNAL_SERVICE_KEY;
if(!secret||secret.length<32)throw new Error('INTERNAL_SERVICE_KEY required');
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const error=(message,code)=>new GraphQLError(message,{extensions:{code}});
function identity(ctx){
 const a=ctx.req.headers.authorization;
 if(typeof a!=='string'||!/^Bearer [^\s]+$/i.test(a))throw error('Authentication required','UNAUTHENTICATED');
 return a;
}
function validId(id){if(!uuid.test(id))throw error('Invalid identifier','BAD_USER_INPUT');return id;}
function paging(args){
 const {page=1,limit=20,search,minPrice,maxPrice}=args;
 if(!Number.isInteger(page)||page<1||page>10000||!Number.isInteger(limit)||limit<1||limit>50||typeof search==='string'&&search.length>200)throw error('Invalid pagination','BAD_USER_INPUT');
 if([minPrice,maxPrice].some(n=>n!=null&&(!Number.isFinite(n)||n<0))||minPrice!=null&&maxPrice!=null&&minPrice>maxPrice)throw error('Invalid price filter','BAD_USER_INPUT');
 const q=new URLSearchParams({page:String(page),limit:String(limit)});
 for(const [k,v] of Object.entries({search,minPrice,maxPrice}))if(v!=null)q.set(k,String(v));
 return q.toString();
}
async function upstream(ctx,env,path,{auth=false,internal=false,body}={}){
 const base=process.env[env];if(!base)throw error('Service unavailable','UPSTREAM_UNAVAILABLE');
 let r;
 try{r=await fetch(new URL(path,base),{method:body===undefined?'GET':'POST',headers:{'x-correlation-id':ctx.correlation,...(ctx.traceparent?{traceparent:ctx.traceparent}:{}),...(auth?{authorization:identity(ctx)}:{}),...(internal?{'x-internal-service-key':secret}:{}),...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(4000),redirect:'error'});}catch(e){if(e instanceof GraphQLError)throw e;throw error('Service unavailable','UPSTREAM_UNAVAILABLE');}
 if(r.status===401)throw error('Authentication required','UNAUTHENTICATED');
 if(r.status===403)throw error('Access denied','FORBIDDEN');
 if(r.status===404)return null;
 if(r.status===400)throw error('Invalid request','BAD_USER_INPUT');
 if(!r.ok)throw error('Service unavailable','UPSTREAM_UNAVAILABLE');
 try{return await r.json();}catch{throw error('Invalid upstream response','UPSTREAM_UNAVAILABLE');}
}
function once(ctx,key,fn){if(!ctx.cache.has(key))ctx.cache.set(key,fn());return ctx.cache.get(key);}
const root={
 vehicle:(a,c)=>once(c,'vehicle:'+validId(a.id),()=>upstream(c,'CATALOG_SERVICE_URL','/api/v2/vehicles/'+a.id)),
 vehicles:(a,c)=>once(c,'vehicles:'+paging(a),()=>upstream(c,'CATALOG_SERVICE_URL','/api/v2/vehicles?'+paging(a))),
 listings:(a,c)=>once(c,'listings:'+paging(a),()=>upstream(c,'SEARCH_SERVICE_URL','/api/v2/search/listings?'+paging(a))),
 me:(_a,c)=>once(c,'me',()=>upstream(c,'USERS_SERVICE_URL','/api/v2/auth/me',{auth:true})),
 myFavorites:(_a,c)=>once(c,'favorites',()=>upstream(c,'FAVORITES_SERVICE_URL','/api/v2/favorites',{auth:true})),
 intervalCheck:async(a,c)=>{
  await root.me({},c);
  const result=await upstream(c,'ESB_SERVICE_URL','/internal/inventory/check',{internal:true,body:{vehicle_id:validId(a.vehicleId),starts_at:a.startsAt,ends_at:a.endsAt}});
  if(typeof result?.blocked!=='boolean'||typeof result.checked_at!=='string'||result.availability_verified!==false)throw error('Invalid inventory response','UPSTREAM_UNAVAILABLE');
  return {blocked:result.blocked,checkedAt:result.checked_at,availabilityVerified:false};
 }
};
function budget(document,operationName){
 const op=getOperationAST(document,operationName);if(!op||op.operation!=='query')throw error('Only query operations are supported','BAD_USER_INPUT');
 const fragments=new Map(document.definitions.filter(d=>d.kind===Kind.FRAGMENT_DEFINITION).map(d=>[d.name.value,d]));
 let count=0;
 function walk(set,depth){
  if(depth>8)throw error('Query depth exceeded','BAD_USER_INPUT');
  for(const item of set.selections){
   if(++count>100)throw error('Query complexity exceeded','BAD_USER_INPUT');
   if(item.kind===Kind.FRAGMENT_SPREAD){const f=fragments.get(item.name.value);if(f)walk(f.selectionSet,depth+1);}
   else if(item.selectionSet)walk(item.selectionSet,depth+1);
  }
 }
 walk(op.selectionSet,1);
}
async function read(req){const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>32768)throw error('Request too large','BAD_USER_INPUT');chunks.push(chunk);}return JSON.parse(Buffer.concat(chunks).toString('utf8'));}
function send(res,status,body){res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(body));}
const server=http.createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 const value=req.headers['x-correlation-id'];const correlation=typeof value==='string'&&/^[a-zA-Z0-9._:-]{1,128}$/.test(value)?value:randomUUID();
 const t=req.headers.traceparent,traceparent=typeof t==='string'&&/^[0-9a-f]{2}-[0-9a-f]{32}-[0-9a-f]{16}-[0-9a-f]{2}$/.test(t)?t:undefined;
 res.setHeader('x-correlation-id',correlation);
 if(req.method==='GET'&&path==='/health/live')return send(res,200,{status:'ok'});
 if(path!=='/graphql'||req.method!=='POST')return send(res,404,{error:'Not found'});
 try{
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))return send(res,415,{errors:[{message:'JSON required'}]});
  const b=await read(req);
  if(!b||typeof b.query!=='string'||b.query.length>12000||b.operationName!=null&&typeof b.operationName!=='string'||b.variables!=null&&(typeof b.variables!=='object'||Array.isArray(b.variables)))throw error('Invalid GraphQL request','BAD_USER_INPUT');
  const document=parse(b.query,{maxTokens:2000});
  const errors=validate(schema,document,undefined,{maxErrors:10});
  if(errors.length)return send(res,400,{errors});
  budget(document,b.operationName);
  const result=await execute({schema,document,rootValue:root,contextValue:{req,correlation,traceparent,cache:new Map()},variableValues:b.variables,operationName:b.operationName});
  return send(res,200,result);
 }catch(e){return send(res,400,{errors:[e instanceof GraphQLError?e:{message:'Invalid GraphQL request'}]});}
});
server.requestTimeout=10000;server.headersTimeout=5000;server.listen(Number(process.env.PORT??3121),'0.0.0.0');
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close());
