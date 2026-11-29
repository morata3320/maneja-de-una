import {HttpException} from '@nestjs/common';
import {createHash,createHmac,timingSafeEqual,randomUUID} from 'node:crypto';
export type Row=Record<string,unknown>;
export class AutosError extends HttpException{
 constructor(detail:string){super({type:'about:blank',title:'Bad Request',status:400,code:'VALIDATION_FAILED',detail},400);}
}
function requiredSecret(name:string){const value=process.env[name];if(!value||value.length<32)throw new Error(name+' required');return value;}
export function fingerprint(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(fingerprint).join(',') + ']';
  if (value !== null && typeof value === 'object')
    return (
      '{' +
      Object.keys(value)
        .sort()
        .map(
          (k) =>
            JSON.stringify(k) +
            ':' +
            fingerprint((value as Record<string, unknown>)[k]),
        )
        .join(',') +
      '}'
    );
  return JSON.stringify(value) ?? 'null';
}
export function pageToken(offset: number, context: string): string {
  const payload = Buffer.from(
    JSON.stringify({ offset, context, expires: Date.now() + 3600000 }),
  ).toString('base64url');
  return (
    payload +
    '.' +
    createHmac('sha256', requiredSecret('PAGINATION_SECRET'))
      .update(payload)
      .digest('base64url')
  );
}
export function pageOffset(token: string | undefined, context: string): number {
  if (!token) return 0;
  try {
    const [payload, signature, ...rest] = token.split('.');
    if (rest.length || !payload || !signature) throw new Error();
    const expected = createHmac('sha256', requiredSecret('PAGINATION_SECRET'))
      .update(payload)
      .digest();
    const actual = Buffer.from(signature, 'base64url');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
      throw new Error();
    const decoded = JSON.parse(
      Buffer.from(payload, 'base64url').toString(),
    ) as { offset: number; context: string; expires: number };
    if (
      decoded.context !== context ||
      decoded.expires < Date.now() ||
      !Number.isSafeInteger(decoded.offset) ||
      decoded.offset < 0
    )
      throw new Error();
    return decoded.offset;
  } catch {
    throw new AutosError('Token de página inválido o expirado.');
  }
}
export function limitSize(value: number | undefined): number {
  // Fuera de search el contrato no impone mínimo: <=0 se interpreta como página vacía.
  return value === undefined ? 100 : Math.max(0, value);
}

export function validate(body:unknown,header:unknown,resource:string,required=false){
 if(typeof header!=='string'||!header.trim()||!Number.isInteger(Number(header)))throw new AutosError('X-Affiliate-Id inválido.');
 if(body===undefined&&!required)body={};
 if(!body||typeof body!=='object'||Array.isArray(body))throw new AutosError('Body inválido.');
 const b=body as Row;
 if(b.maximum_results!==undefined&&(typeof b.maximum_results!=='number'||!Number.isInteger(b.maximum_results)))throw new AutosError('maximum_results inválido.');
 if(b.page!==undefined&&typeof b.page!=='string')throw new AutosError('page inválido.');
 if(b.last_modified!==undefined&&(typeof b.last_modified!=='string'||!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(b.last_modified)||!Number.isFinite(Date.parse(b.last_modified))))throw new AutosError('last_modified inválido.');
 if(b.languages!==undefined&&(!Array.isArray(b.languages)||b.languages.some(x=>typeof x!=='string')))throw new AutosError('languages inválido.');
 if(resource==='suppliers'&&b.suppliers!==undefined&&(!Array.isArray(b.suppliers)||b.suppliers.some(x=>!Number.isInteger(x))))throw new AutosError('suppliers inválido.');
 const {page,...filters}=b;
 const context=createHash('sha256').update(fingerprint({affiliate:String(header),resource,filters})).digest('hex');
 return {b,offset:pageOffset(page as string|undefined,context),limit:limitSize(b.maximum_results as number|undefined),context};
}
export function response(rows:Row[],total:number,p:{offset:number;limit:number;context:string}){
 return {request_id:randomUUID(),data:rows,metadata:{total_results:total,next_page:p.limit>0&&p.offset+p.limit<total?pageToken(p.offset+p.limit,p.context):null}};
}
