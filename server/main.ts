import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { z } from 'zod';
import { AppModule } from './app.module';
import { allowedOrigins } from '../shared/config/environment';

async function bootstrap() {
  const config = z
    .object({
      PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    })
    .parse(process.env);

  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  app.enableCors({ origin: allowedOrigins(), credentials: true });
  await app.listen(config.PORT, '127.0.0.1');
}

bootstrap().catch((error: unknown) => {
  console.error('Failed to start the API', error);
  process.exit(1);
});
