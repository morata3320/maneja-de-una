import {BadRequestException,Body,ConflictException,Controller,Headers,Post} from '@nestjs/common';
import {IsInt,IsUUID,Length,Matches,Min,Max} from 'class-validator';
import {Transform,Type} from 'class-transformer';
import {ReservationsService} from './service.js';
import {actor} from './identity.js';
class PaymentDto{
 @IsUUID() reservationId!:string;
 @Transform(({value})=>typeof value==='string'?value.trim():value) @Length(2,80) @Matches(/^(?!\d+$)[\p{L} .'-]+$/u) cardholderName!:string;
 @Transform(({value})=>typeof value==='string'?value.replace(/\s/g,''):value) @Matches(/^\d{13,19}$/) cardNumber!:string;
 @Type(()=>Number) @IsInt() @Min(1) @Max(12) expiryMonth!:number;
 @Type(()=>Number) @IsInt() expiryYear!:number;
 @Matches(/^\d{3,4}$/) cvv!:string;
}
function brand(n:string){return n.startsWith('4')?'VISA':/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(n)?'MASTERCARD':/^3[47]/.test(n)?'AMEX':'UNKNOWN';}
@Controller('api/v2/payments')
export class PublicPaymentCommandController{
 constructor(private readonly s:ReservationsService){}
 @Post('simulate') async simulate(@Body() b:PaymentDto,@Headers('authorization') a?:string){
  const u=await actor(a);await this.s.owned(b.reservationId,u);
  const now=new Date(),year=b.expiryYear<100?2000+b.expiryYear:b.expiryYear;
  if(year<now.getFullYear()||year===now.getFullYear()&&b.expiryMonth<now.getMonth()+1||year>now.getFullYear()+20)throw new BadRequestException('Fecha de expiración inválida');
  const card={brand:brand(b.cardNumber),last4:b.cardNumber.slice(-4)};
  // Never persist or forward PAN, CVV, cardholder or expiry.
  await this.s.pay(b.reservationId,{...card,payerId:u.id});
  const r=await this.s.wait(b.reservationId,u,['AUTHORIZING','CANCELLING','REFUNDING']);
  if(r.status!=='CONFIRMED'||!r.payment_reference)throw new ConflictException('Pago no confirmado');
  return {status:'APPROVED',paymentReference:r.payment_reference,amount:Number(r.amount),currency:r.currency,card};
 }
}
