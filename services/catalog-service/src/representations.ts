type Row=Record<string,unknown>;
type Page={data:Row[];total:number;page:number;limit:number};
type Representation='json'|'hal'|'jsonld';
const formats:Record<string,Representation>={'application/json':'json','application/hal+json':'hal','application/ld+json':'jsonld'};
export function representation(accept?:string):Representation{
 const choices=(accept??'').split(',').map((item,index)=>{
  const [media,...params]=item.trim().toLowerCase().split(';');
  const q=params.find(p=>p.trim().startsWith('q='));
  const weight=q===undefined?1:Number(q.trim().slice(2));
  return {media,weight,index};
 }).filter(x=>Number.isFinite(x.weight)&&x.weight>0&&x.weight<=1&&Object.hasOwn(formats,x.media));
 choices.sort((a,b)=>b.weight-a.weight||a.index-b.index);
 return choices.length?formats[choices[0].media]:'json';
}
export const mediaType=(r:Representation)=>r==='hal'?'application/hal+json':r==='jsonld'?'application/ld+json':'application/json';
const base='/api/v2/vehicles';
const context={ '@vocab':'https://schema.org/',mdu:'urn:maneja:vocab:',pricePerDay:'mdu:pricePerDay',currency:'mdu:currency',total:'mdu:total',page:'mdu:page',limit:'mdu:limit',availabilityVerified:'mdu:availabilityVerified' };
function publicVehicle(v:Row):Row{
 const keys=['id','brand','model','category','description','year','color','transmission','fuelType','seats','doors','bagCapacity','pricePerDay','active'];
 return Object.fromEntries(keys.filter(k=>v[k]!==undefined).map(k=>[k,v[k]]));
}
function self(v:Row){return base+'/'+encodeURIComponent(String(v.id));}
function linked(v:Row){return {...publicVehicle(v),_links:{self:{href:self(v)},collection:{href:base}}};}
function semantic(v:Row){
 const r:Row={'@id':'urn:maneja:vehicle:'+String(v.id),'@type':'Vehicle',identifier:v.id,url:self(v),availabilityVerified:false};
 if(typeof v.brand==='string')r.brand={'@type':'Brand',name:v.brand};
 if(typeof v.model==='string')r.model=v.model;
 if(typeof v.description==='string')r.description=v.description;
 if(typeof v.year==='number')r.vehicleModelDate=String(v.year);
 if(typeof v.color==='string')r.color=v.color;
 if(typeof v.transmission==='string')r.vehicleTransmission=v.transmission;
 if(typeof v.fuelType==='string')r.fuelType=v.fuelType;
 if(typeof v.seats==='number')r.vehicleSeatingCapacity=v.seats;
 if(typeof v.pricePerDay==='number'){r.pricePerDay=v.pricePerDay;r.currency='USD';}
 return r;
}
export function vehicleView(v:Row,r:Representation){
 if(r==='hal')return linked(v);
 if(r==='jsonld')return {'@context':context,...semantic(v)};
 return v;
}
function pageHref(q:Row,p:number,limit:number){
 const u=new URLSearchParams();
 for(const key of ['search','brand','model','category','transmission','fuelType','minPrice','maxPrice','sort']){
  if(typeof q[key]==='string')u.set(key,q[key] as string);
 }
 u.set('page',String(p));u.set('limit',String(limit));
 return base+'?'+u.toString();
}
export function vehiclesView(v:Page,r:Representation,q:Row){
 if(r==='json')return v;
 if(r==='jsonld')return {'@context':context,'@type':'ItemList',numberOfItems:v.total,total:v.total,page:v.page,limit:v.limit,availabilityVerified:false,itemListElement:v.data.map((item,i)=>({'@type':'ListItem',position:(v.page-1)*v.limit+i+1,item:semantic(item)}))};
 const last=Math.max(1,Math.ceil(v.total/v.limit));
 const links:Row={self:{href:pageHref(q,v.page,v.limit)},first:{href:pageHref(q,1,v.limit)},last:{href:pageHref(q,last,v.limit)}};
 if(v.page>1)links.prev={href:pageHref(q,v.page-1,v.limit)};
 if(v.page<last)links.next={href:pageHref(q,v.page+1,v.limit)};
 return {total:v.total,page:v.page,limit:v.limit,availabilityVerified:false,_links:links,_embedded:{vehicles:v.data.map(linked)}};
}
