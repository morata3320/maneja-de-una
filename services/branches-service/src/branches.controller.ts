import { Body, Controller, Delete, Get, Headers, HttpCode, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { BranchesService } from './branches.service.js';
import { AdminGuard } from './admin.guard.js';

@Controller('api/v2')
export class BranchesController {
  constructor(private readonly s: BranchesService) {}

  @Get(':resource')
  list(@Param('resource') r: string, @Query() q: Record<string, unknown>) { return this.s.list(r,q); }
  @Get(':resource/:id')
  get(@Param('resource') r: string, @Param('id') id: string) { return this.s.get(r,id); }
  @Post(':resource')
  @UseGuards(AdminGuard)
  create(@Param('resource') r: string, @Body() b: Record<string, unknown>, @Headers('x-correlation-id') c?: string) { return this.s.write(r,b,undefined,c); }
  @Put(':resource/:id')
  @UseGuards(AdminGuard)
  put(@Param('resource') r: string, @Param('id') id: string, @Body() b: Record<string, unknown>, @Headers('x-correlation-id') c?: string) { return this.s.write(r,b,id,c); }
  @Patch(':resource/:id')
  @UseGuards(AdminGuard)
  patch(@Param('resource') r: string, @Param('id') id: string, @Body() b: Record<string, unknown>, @Headers('x-correlation-id') c?: string) { return this.s.write(r,b,id,c); }
  @Delete(':resource/:id')
  @UseGuards(AdminGuard)
  @HttpCode(204)
  remove(@Param('resource') r: string, @Param('id') id: string, @Headers('x-correlation-id') c?: string) { return this.s.remove(r,id,c); }
}
