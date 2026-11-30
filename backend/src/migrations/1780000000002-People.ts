import { MigrationInterface, QueryRunner } from 'typeorm';
export class People1780000000002 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE users ADD "accountRole" varchar NOT NULL DEFAULT 'user' CHECK ("accountRole" IN ('user','global_admin'));
      ALTER TABLE users ADD "deletedAt" timestamp;
      ALTER TABLE users ADD "mustChangePassword" boolean NOT NULL DEFAULT false;
      ALTER TABLE users ADD "temporaryPasswordExpiresAt" timestamp;
      ALTER TABLE users ADD "authVersion" integer NOT NULL DEFAULT 0;
      ALTER TABLE board_members ADD "deletedAt" timestamp;
      CREATE INDEX members_active_idx ON board_members ("userId", "boardId") WHERE "deletedAt" IS NULL;
      CREATE UNIQUE INDEX members_active_owner_idx ON board_members ("boardId") WHERE role='owner' AND "deletedAt" IS NULL;
      CREATE TABLE account_audit (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "actorId" uuid NOT NULL REFERENCES users(id), "targetId" uuid NOT NULL REFERENCES users(id), action varchar NOT NULL, details jsonb, "createdAt" timestamp NOT NULL DEFAULT now());
      CREATE INDEX account_audit_target_idx ON account_audit ("targetId", "createdAt" DESC);
    `);
  }
  async down(): Promise<void> { throw new Error('Restore a verified backup instead of removing account history.'); }
}
