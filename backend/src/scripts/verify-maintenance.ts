import 'reflect-metadata';
import assert from 'node:assert/strict';
import { env } from '../config/env';
import { AppDataSource } from '../config/database';
import { guard } from './maintenance';
import { seed, fixtureId } from '../seed/seed';
import { Card } from '../entities/Card';
import { Comment } from '../entities/Comment';

async function main() {
  guard('test');
  const original = { ...env };
  try {
    for (const mode of ['demo', 'test', 'reset'] as const) {
      Object.assign(env, { NODE_ENV: 'production', DB_HOST: 'unreachable-production-host', DB_NAME: 'production' });
      assert.throws(() => guard(mode), /Maintenance denied/);
    }
    Object.assign(env, original, { NODE_ENV: 'development', DB_HOST: 'db', DB_NAME: 'taskflow_dev' });
    assert.throws(() => guard('reset'), /CONFIRM_DATABASE/);
    Object.assign(env, original, { DB_HOST: 'db' }); assert.throws(() => guard('test'), /Maintenance denied/);
  } finally { Object.assign(env, original); }
  await AppDataSource.initialize();
  try {
    assert.equal((await AppDataSource.runMigrations()).length, 0, 'Second migration run should be a no-op');
    const count = async () => (await AppDataSource.query('SELECT (SELECT count(*)::int FROM users) users, (SELECT count(*)::int FROM cards) cards, (SELECT count(*)::int FROM comments) comments, (SELECT count(*)::int FROM activity_logs) activities'))[0];
    const before = await count();
    const cards = AppDataSource.getRepository(Card), comments = AppDataSource.getRepository(Comment);
    const cardId = fixtureId(6, 0, true), commentId = fixtureId(7, 0, true);
    const oldTitle = (await cards.findOneByOrFail({ id: cardId })).title;
    await cards.update(cardId, { title: 'Preserve this local edit' });
    await comments.delete(commentId);
    await seed(true); await seed(true);
    assert.deepEqual(await count(), before, 'Repeated seed must repair missing records without duplicating data');
    assert.equal((await cards.findOneByOrFail({ id: cardId })).title, 'Preserve this local edit');
    await cards.update(cardId, { title: oldTitle });
    const rows = await AppDataSource.query('SELECT "referenceDate" FROM seed_manifests WHERE name=$1', ['test-v1']);
    assert.equal(new Date(rows[0].referenceDate).toISOString(), '2026-06-15T12:00:00.000Z');
    console.log('Maintenance checks passed: production/host/confirmation guards, migration rerun, seed repair/idempotence/edit preservation.');
  } finally { await AppDataSource.destroy(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
