import {Controller,Get,Headers} from '@nestjs/common';import {actor} from './identity.js';import {PaymentsService} from './service.js';
@Controller('api/v2/payments')
export class PublicPaymentsController{constructor(private readonly s:PaymentsService){}@Get() async list(@Headers('authorization') a?:string){await actor(a,true);return this.s.list();}}
