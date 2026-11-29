import { Body, Controller, Get, Headers, Patch, Post, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ListingsService } from './service.js';
import { AdminGuard } from './admin.guard.js';
@Controller('api/v2/listings')
export class ListingsController {
 constructor(private readonly s:ListingsService){}
 @Get() list(){return this.s.list();}
 @Post() @UseGuards(AdminGuard) create(@Body() b:{vehicle_id:string;published_price:number},@Headers('x-correlation-id') c?:string){return this.s.create(b?.vehicle_id,b?.published_price,c);}
 @Patch(':id') @UseGuards(AdminGuard) update(@Param('id',ParseUUIDPipe) id:string,@Body() b:{visible?:boolean;published_price?:number},@Headers('x-correlation-id') c?:string){return this.s.update(id,b,c);}
 @Patch(':id/visibility') @UseGuards(AdminGuard) visibility(@Param('id',ParseUUIDPipe) id:string,@Body() b:{visible:boolean},@Headers('x-correlation-id') c?:string){return this.s.update(id,{visible:b?.visible},c);}
}
