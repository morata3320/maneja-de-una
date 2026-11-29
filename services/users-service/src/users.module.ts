import { Module } from '@nestjs/common';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';
import { Database } from './database.js';
@Module({controllers:[UsersController],providers:[UsersService,Database]}) export class UsersModule {}
