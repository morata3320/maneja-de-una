import {SaxesParser} from 'saxes';
const SOAP='http://schemas.xmlsoap.org/soap/envelope/',NS='urn:maneja:inventory:v1';
export function parseSoap(xml){
 const stack=[],values={},names=['vehicleId','startsAt','endsAt'];let count=0,root=false,body=false,operation=false;
 const parser=new SaxesParser({xmlns:true});
 const fail=()=>{throw new Error('Invalid SOAP document');};
 parser.on('doctype',fail);parser.on('error',fail);parser.on('processinginstruction',fail);
 parser.on('opentag',tag=>{
  const depth=stack.length;
  if(depth===0){if(root||tag.uri!==SOAP||tag.local!=='Envelope')fail();root=true;}
  else if(depth===1){if(body||tag.uri!==SOAP||tag.local!=='Body')fail();body=true;}
  else if(depth===2){if(operation||tag.uri!==NS||tag.local!=='CheckIntervalRequest')fail();operation=true;}
  else if(depth===3){if(tag.uri!==NS||tag.local!==names[count]||count>=3)fail();values[tag.local]='';count++;}
  else fail();
  if(Object.values(tag.attributes).some(a=>a.uri!=='http://www.w3.org/2000/xmlns/'))fail();
  stack.push(tag.local);
 });
 function content(t){if(stack.length===4)values[stack[3]]+=t;else if(t.trim())fail();}
 parser.on('text',content);parser.on('cdata',content);
 parser.on('closetag',()=>stack.pop());
 parser.write(xml).close();
 if(!root||!body||!operation||count!==3||stack.length)fail();
 return {vehicle_id:values.vehicleId.trim(),starts_at:values.startsAt.trim(),ends_at:values.endsAt.trim()};
}
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const envelope=body=>'<?xml version="1.0" encoding="UTF-8"?><soap:Envelope xmlns:soap="'+SOAP+'" xmlns:mdu="'+NS+'"><soap:Body>'+body+'</soap:Body></soap:Envelope>';
export const soapResult=r=>envelope('<mdu:CheckIntervalResponse><mdu:blocked>'+String(r.blocked)+'</mdu:blocked><mdu:checkedAt>'+escape(r.checked_at)+'</mdu:checkedAt><mdu:availabilityVerified>false</mdu:availabilityVerified></mdu:CheckIntervalResponse>');
export const soapFault=(code,message)=>envelope('<soap:Fault><faultcode>soap:'+code+'</faultcode><faultstring>'+escape(message)+'</faultstring></soap:Fault>');
