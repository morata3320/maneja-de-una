import {Body,Controller,Delete,Get,Headers,HttpCode,Param,ParseIntPipe,Patch,Post,Put,Query,UseGuards} from '@nestjs/common';
import {IsBoolean,IsOptional,IsString,Length} from 'class-validator';
import {SuppliersService} from './suppliers.service.js';
import {AdminGuard} from './admin.guard.js';
class Create {@IsString() @Length(2,200) name!:string;@IsOptional() @IsBoolean() active?:boolean;}
class Update {@IsOptional() @IsString() @Length(2,200) name?:string;@IsOptional() @IsBoolean() active?:boolean;}
@Controller('api/v2/suppliers')
export class SuppliersController{
 constructor(private readonly s:SuppliersService){}
 @Get() list(@Query() q:Record<string,unknown>){return this.s.list(q);}
 @Get(':id') get(@Param('id',ParseIntPipe) id:number){return this.s.get(id);}
 @Post() @UseGuards(AdminGuard) create(@Body() b:Create,@Headers('x-correlation-id') c?:string){return this.s.create(b,c);}
 @Put(':id') @UseGuards(AdminGuard) put(@Param('id',ParseIntPipe) id:number,@Body() b:Update,@Headers('x-correlation-id') c?:string){return this.s.update(id,b,c);}
 @Patch(':id') @UseGuards(AdminGuard) patch(@Param('id',ParseIntPipe) id:number,@Body() b:Update,@Headers('x-correlation-id') c?:string){return this.s.update(id,b,c);}
 @Delete(':id') @UseGuards(AdminGuard) @HttpCode(204) async remove(@Param('id',ParseIntPipe) id:number,@Headers('x-correlation-id') c?:string){await this.s.update(id,{active:false},c);}
}
