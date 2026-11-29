import 'reflect-metadata';
import { AppDataSource } from '../config/database';
import { env } from '../config/env';
import { seed } from '../seed/seed';

export function guard(mode: 'demo' | 'test' | 'reset') {
  const test = mode === 'test';
  if (env.NODE_ENV !== (test ? 'test' : 'development') || env.DB_HOST !== (test ? 'test-db' : 'db') || env.DB_NAME !== (test ? 'taskflow_test' : 'taskflow_dev')) {
    throw new Error('Maintenance denied: only the dedicated local development or test database is allowed.');
  }
  if (mode === 'reset' && process.env.CONFIRM_DATABASE !== env.DB_NAME) throw new Error('Set CONFIRM_DATABASE to the exact local database name.');
}
async function main() {
  const action = process.argv[2];
  if (!['migrate', 'seed', 'seed-test', 'reset'].includes(action)) throw new Error('Unknown maintenance action');
  if (action !== 'migrate') guard(action === 'seed-test' ? 'test' : action === 'reset' ? 'reset' : 'demo');
  await AppDataSource.initialize();
  try {
    if (action === 'reset') await AppDataSource.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
    await AppDataSource.runMigrations();
    if (action === 'seed-test') await AppDataSource.query('TRUNCATE boards, users, seed_manifests CASCADE');
    if (action === 'seed' || action === 'seed-test') await seed(action === 'seed-test');
  } finally { await AppDataSource.destroy(); }
}
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
