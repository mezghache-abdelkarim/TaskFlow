import { MigrationInterface, QueryRunner } from 'typeorm';
export class TaskFlow1780000000001 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE columns ADD "statusCategory" varchar NOT NULL DEFAULT 'todo';
      UPDATE columns SET "statusCategory" = CASE name WHEN 'Done' THEN 'done' WHEN 'In Progress' THEN 'active' WHEN 'Review' THEN 'active' ELSE 'todo' END;
      ALTER TABLE columns ADD CONSTRAINT columns_status_check CHECK ("statusCategory" IN ('todo','active','done'));
      ALTER TABLE cards ADD CONSTRAINT cards_priority_check CHECK (priority IN ('low','medium','high','urgent'));
      ALTER TABLE board_members ADD CONSTRAINT members_role_check CHECK (role IN ('owner','admin','member','viewer'));
      CREATE INDEX cards_created_idx ON cards ("createdAt");
      CREATE INDEX cards_column_idx ON cards ("columnId", position);
      CREATE INDEX columns_board_idx ON columns ("boardId", position);
      CREATE INDEX members_user_idx ON board_members ("userId", "boardId");
      CREATE INDEX activity_board_idx ON activity_logs ("boardId", "createdAt" DESC);
      CREATE INDEX activity_card_idx ON activity_logs ("cardId", "createdAt" DESC);
      CREATE TABLE seed_manifests (name varchar PRIMARY KEY, "referenceDate" timestamp NOT NULL);
    `);
  }
  async down(): Promise<void> { throw new Error('Restore a backup rather than dropping TaskFlow data.'); }
}
