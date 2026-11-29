import { Body, Controller, Delete, Get, Headers, HttpCode, Param, Patch, Post, Put, Query, UseGuards, ServiceUnavailableException, Res } from '@nestjs/common';
import {CatalogService} from './service.js';
import {AdminGuard} from './admin.guard.js';
import {representation,mediaType,vehicleView,vehiclesView} from './representations.js';
type ResponseHeaders={setHeader(name:string,value:string):unknown};
@Controller('api/v2')
export class CatalogController{
  constructor(private readonly s:CatalogService){}
  @Get('vehicles') async vehicles(@Query() q:Record<string,unknown>,@Headers('accept') accept:string|undefined,@Res({passthrough:true}) res:ResponseHeaders){const data=await this.s.vehicles(q),format=representation(accept);res.setHeader('Vary','Accept');res.setHeader('Content-Type',mediaType(format)+'; charset=utf-8');return vehiclesView(data,format,q);}
  @Get('vehicles/:id') async vehicle(@Param('id') id:string,@Query() q:Record<string,unknown>,@Headers('accept') accept:string|undefined,@Res({passthrough:true}) res:ResponseHeaders){if(q.startDate!==undefined||q.endDate!==undefined)throw new ServiceUnavailableException('Disponibilidad aún no migrada');const data=await this.s.vehicle(id),format=representation(accept);res.setHeader('Vary','Accept');res.setHeader('Content-Type',mediaType(format)+'; charset=utf-8');return vehicleView(data,format);}
  @Get(':resource') list(@Param('resource') r:string,@Query() q:Record<string,unknown>){return this.s.list(r,q);}
  @Get(':resource/:id') get(@Param('resource') r:string,@Param('id') id:string){return this.s.get(r,id);}
  @Post(':resource') @UseGuards(AdminGuard) create(@Param('resource') r:string,@Body() b:Record<string,unknown>,@Headers('x-correlation-id') c?:string){return this.s.write(r,b,undefined,c);}
  @Put(':resource/:id') @UseGuards(AdminGuard) put(@Param('resource') r:string,@Param('id') id:string,@Body() b:Record<string,unknown>,@Headers('x-correlation-id') c?:string){return this.s.write(r,b,id,c);}
  @Patch(':resource/:id') @UseGuards(AdminGuard) patch(@Param('resource') r:string,@Param('id') id:string,@Body() b:Record<string,unknown>,@Headers('x-correlation-id') c?:string){return this.s.write(r,b,id,c);}
  @Delete(':resource/:id') @UseGuards(AdminGuard) @HttpCode(204) async remove(@Param('resource') r:string,@Param('id') id:string,@Headers('x-correlation-id') c?:string){await this.s.remove(r,id,c);}
  @Post('/internal/vehicle-metadata') @UseGuards(AdminGuard) metadata(@Body() b:Record<string,unknown>,@Headers('x-correlation-id') c?:string){return this.s.writeMetadata(b,undefined,c);}
  @Patch('/internal/vehicle-metadata/:id') @UseGuards(AdminGuard) updateMetadata(@Param('id') id:string,@Body() b:Record<string,unknown>,@Headers('x-correlation-id') c?:string){return this.s.writeMetadata(b,id,c);}
}
