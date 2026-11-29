import { MigrationInterface, QueryRunner } from 'typeorm';

/** Frozen baseline of the original schema. Never invokes synchronize(). */
export class Initial1780000000000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    if (await q.hasTable('users')) throw new Error('Existing schema detected. Follow docs/architecture.md baseline adoption procedure.');
    await q.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await q.query(`
      CREATE TABLE users (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), name varchar NOT NULL, email varchar NOT NULL UNIQUE, password varchar NOT NULL, "avatarColor" varchar NOT NULL, "createdAt" timestamp NOT NULL DEFAULT now(), "updatedAt" timestamp NOT NULL DEFAULT now());
      CREATE TABLE boards (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), name varchar NOT NULL, description text, "ownerId" uuid NOT NULL REFERENCES users(id), "createdAt" timestamp NOT NULL DEFAULT now(), "updatedAt" timestamp NOT NULL DEFAULT now());
      CREATE TABLE board_members (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "boardId" uuid NOT NULL REFERENCES boards(id) ON DELETE CASCADE, "userId" uuid NOT NULL REFERENCES users(id), role varchar NOT NULL DEFAULT 'member', "createdAt" timestamp NOT NULL DEFAULT now(), UNIQUE ("boardId", "userId"));
      CREATE TABLE columns (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "boardId" uuid NOT NULL REFERENCES boards(id) ON DELETE CASCADE, name varchar NOT NULL, position integer NOT NULL, color varchar, "createdAt" timestamp NOT NULL DEFAULT now(), "updatedAt" timestamp NOT NULL DEFAULT now());
      CREATE TABLE cards (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "columnId" uuid NOT NULL REFERENCES columns(id) ON DELETE CASCADE, title varchar NOT NULL, description text, position integer NOT NULL, "dueDate" timestamp, priority varchar NOT NULL DEFAULT 'medium', "createdById" uuid NOT NULL REFERENCES users(id), "createdAt" timestamp NOT NULL DEFAULT now(), "updatedAt" timestamp NOT NULL DEFAULT now());
      CREATE TABLE labels (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "boardId" uuid NOT NULL REFERENCES boards(id) ON DELETE CASCADE, name varchar NOT NULL, color varchar NOT NULL);
      CREATE TABLE card_assignees ("cardsId" uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE, "usersId" uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY ("cardsId", "usersId"));
      CREATE TABLE card_labels ("cardsId" uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE, "labelsId" uuid NOT NULL REFERENCES labels(id) ON DELETE CASCADE, PRIMARY KEY ("cardsId", "labelsId"));
      CREATE TABLE comments (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "cardId" uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE, "userId" uuid NOT NULL REFERENCES users(id), content text NOT NULL, "createdAt" timestamp NOT NULL DEFAULT now(), "updatedAt" timestamp NOT NULL DEFAULT now());
      CREATE TABLE checklists (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "cardId" uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE, title varchar NOT NULL, position integer NOT NULL);
      CREATE TABLE checklist_items (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "checklistId" uuid NOT NULL REFERENCES checklists(id) ON DELETE CASCADE, title varchar NOT NULL, "isCompleted" boolean NOT NULL DEFAULT false, position integer NOT NULL);
      CREATE TABLE activity_logs (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "boardId" uuid NOT NULL REFERENCES boards(id) ON DELETE CASCADE, "cardId" uuid REFERENCES cards(id) ON DELETE SET NULL, "userId" uuid NOT NULL REFERENCES users(id), action varchar NOT NULL, details jsonb, "createdAt" timestamp NOT NULL DEFAULT now());
    `);
  }
  async down(): Promise<void> { throw new Error('Baseline rollback is intentionally disabled; restore a verified backup.'); }
}
