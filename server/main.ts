import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { z } from 'zod';
import { allowedOrigins } from '../shared/config/environment';
import { AppModule } from './app.module';

export async function createApp(options: { logger?: false } = {}) {
  const app = await NestFactory.create(AppModule, { ...options, bodyParser: true });
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.enableCors({ origin: allowedOrigins(), credentials: true, exposedHeaders: ['X-Request-Id'] });
  app.enableShutdownHooks();
  return app;
}

async function bootstrap() {
  const config = z
    .object({ PORT: z.coerce.number().int().min(1).max(65535).default(3001), HOST: z.string().default('127.0.0.1') })
    .parse(process.env);
  const app = await createApp();
  await app.listen(config.PORT, config.HOST);
  console.log(`Velora API listening on http://${config.HOST}:${config.PORT}/api`);
}

if (require.main === module) {
  bootstrap().catch((error: unknown) => {
    console.error('Failed to start the API', error);
    process.exit(1);
  });
}
