import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { BranchesModule } from './branches.module.js';
const app=await NestFactory.create(BranchesModule);app.useGlobalPipes(new ValidationPipe({whitelist:true,forbidNonWhitelisted:true,transform:true}));app.enableShutdownHooks();await app.listen(Number(process.env.PORT??3104),'0.0.0.0');
