import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ReservationsModule } from './module.js';
const app = await NestFactory.create(ReservationsModule);
await app.listen(Number(process.env.PORT ?? 3110), '0.0.0.0');
