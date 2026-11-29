import 'reflect-metadata';
import {ValidationPipe} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ReservationsModule } from './module.js';
const app = await NestFactory.create(ReservationsModule);
app.useGlobalPipes(new ValidationPipe({whitelist:true,forbidNonWhitelisted:true,transform:true}));app.enableShutdownHooks();
await app.listen(Number(process.env.PORT ?? 3110), '0.0.0.0');
