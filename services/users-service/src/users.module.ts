import { Module } from '@nestjs/common';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';
import { Database } from './database.js';
import { HealthController } from './health.controller.js';
import {SigningKeys} from './signing-keys.js';
import {AdminUsersController} from './admin.controller.js';
import {LegacyAuthController,LegacyHealthController} from './v1.controller.js';
@Module({controllers:[UsersController,HealthController,AdminUsersController,LegacyAuthController,LegacyHealthController],providers:[UsersService,Database,SigningKeys]}) export class UsersModule {}
