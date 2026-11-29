import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { UsersModule } from './users.module.js';
const app = await NestFactory.create(UsersModule); app.useGlobalPipes(new ValidationPipe({whitelist:true,forbidNonWhitelisted:true,transform:true})); app.enableShutdownHooks(); await app.listen(Number(process.env.PORT??3101),'0.0.0.0');
