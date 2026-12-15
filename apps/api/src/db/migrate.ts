import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { join } from 'path';
import { Pool } from 'pg';

/** Applies pending SQL migrations from ./drizzle. Safe to run on every boot. */
export async function runMigrations(pool: Pool) {
  await pool.query('CREATE EXTENSION IF NOT EXISTS pgcrypto');
  const folder = join(__dirname, '..', '..', 'drizzle');
  await migrate(drizzle(pool), { migrationsFolder: folder });
}
