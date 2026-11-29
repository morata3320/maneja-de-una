import'reflect-metadata';import{ValidationPipe}from'@nestjs/common';import{NestFactory}from'@nestjs/core';import{startGrpc}from'./grpc.server.js';import{AvailabilityService}from'./service.js';import{AvailabilityModule}from'./module.js';const a=await NestFactory.create(AvailabilityModule);a.useGlobalPipes(new ValidationPipe({whitelist:true,forbidNonWhitelisted:true,transform:true}));a.enableShutdownHooks();await a.listen(Number(process.env.PORT??3108),'0.0.0.0');

const grpc=await startGrpc(a.get(AvailabilityService));
process.once('SIGTERM',()=>grpc.forceShutdown());process.once('SIGINT',()=>grpc.forceShutdown());
