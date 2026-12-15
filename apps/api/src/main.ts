import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { PG_POOL } from './db/db.module';
import { runMigrations } from './db/migrate';
import { seed } from './db/seed';

export async function createApp() {
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn', 'log'] });
  app.enableCors({ origin: true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: false }));
  app.enableShutdownHooks();
  const pool = app.get(PG_POOL);
  await runMigrations(pool);
  await seed(pool, (m) => Logger.log(m, 'Seed'));
  return app;
}

if (require.main === module) {
  if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is required in production');
  }
  createApp().then(async (app) => {
    const port = Number(process.env.PORT || 3000);
    await app.listen(port, '0.0.0.0');
    Logger.log(`Nextchair API escuchando en :${port}`, 'Bootstrap');
  });
}
