import {Injectable,UnauthorizedException} from '@nestjs/common';
import {createPrivateKey,createPublicKey,generateKeyPairSync,type KeyObject} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {calculateJwkThumbprint,exportJWK,SignJWT,jwtVerify,decodeProtectedHeader} from 'jose';

@Injectable()
export class SigningKeys {
 private readonly privateKey:KeyObject;
 private readonly publicKey:KeyObject;
 constructor(){
  const file=process.env.JWT_PRIVATE_KEY_FILE;
  if(file){this.privateKey=createPrivateKey(readFileSync(file));this.publicKey=createPublicKey(this.privateKey);}
  else if(process.env.NODE_ENV!=='production'&&process.env.JWT_ALLOW_EPHEMERAL_KEY==='true'){
   const keys=generateKeyPairSync('rsa',{modulusLength:3072});this.privateKey=keys.privateKey;this.publicKey=keys.publicKey;
  }else throw new Error('JWT_PRIVATE_KEY_FILE required; ephemeral signing is development only');
  if(this.privateKey.asymmetricKeyType!=='rsa'||(this.privateKey.asymmetricKeyDetails?.modulusLength??0)<2048)throw new Error('RSA key of at least 2048 bits required');
 }
 private async publicJwk(){const key=await exportJWK(this.publicKey);return {...key,kid:await calculateJwkThumbprint(key),use:'sig',alg:'RS256'};}
 async jwks(){return {keys:[await this.publicJwk()]};}
 async sign(user:{id:string;role:string;email:string}){
  const jwk=await this.publicJwk();
  return new SignJWT({role:user.role,email:user.email}).setProtectedHeader({alg:'RS256',kid:jwk.kid,typ:'JWT'}).setSubject(user.id).setIssuer('urn:maneja:internal').setAudience('maneja-web').setIssuedAt().setExpirationTime(process.env.JWT_EXPIRES_IN??'1h').sign(this.privateKey);
 }
 async verify(token:string){
  const h=decodeProtectedHeader(token),jwk=await this.publicJwk();
  if(h.alg==='RS256'&&h.kid===jwk.kid){
   return (await jwtVerify(token,this.publicKey,{algorithms:['RS256'],issuer:'urn:maneja:internal',audience:'maneja-web',requiredClaims:['sub','iat','exp']})).payload;
  }
  // Explicit development-only migration bridge. Disabled by default.
  const s=process.env.JWT_SECRET;
  if(process.env.NODE_ENV!=='production'&&process.env.JWT_ALLOW_LEGACY_HS256==='true'&&h.alg==='HS256'&&s&&s.length>=32){
   const {payload}=await jwtVerify(token,new TextEncoder().encode(s),{algorithms:['HS256'],issuer:['urn:maneja:internal','maneja-users-service'],audience:['maneja-web','maneja-api'],requiredClaims:['sub','iat','exp']});
   const audiences=Array.isArray(payload.aud)?payload.aud:[payload.aud];
   if(payload.iss==='urn:maneja:internal'&&audiences.includes('maneja-web')||payload.iss==='maneja-users-service'&&audiences.includes('maneja-api'))return payload;
  }
  throw new UnauthorizedException('Token inválido');
 }
}
