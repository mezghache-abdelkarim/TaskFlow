# Architecture and maintenance

## Application boundaries

React pages use the existing typed fetch client and Zustand auth/board stores. Nginx serves the SPA and proxies same-origin `/api` requests to Express. Route handlers validate inputs and authorize membership/roles; services use TypeORM repositories. PostgreSQL stores all application data. There is no third-party analytics, mail, or realtime dependency.

A board is one project. Its memberships are its team. Owner/admin/member/viewer are project roles. The separate global administrator role controls People and account lifecycle without bypassing ordinary board membership checks. Task state is inherited from a column's `statusCategory`; custom names and column order remain independent.

## Data and access

The ten original entities remain: User, Board, BoardMember, BoardColumn, Card, Label, Comment, Checklist, ChecklistItem, and ActivityLog. TaskFlow adds a column category and a maintenance-only `seed_manifests` table; it does not introduce duplicate task, team, or project models. A subsequent People migration adds account roles, soft-deletion/onboarding/session-version fields, inactive memberships, and an account audit table.

Every project aggregate starts with membership-scoped boards. SQL values are bound parameters. Analytics uses a repeatable-read transaction so summary and breakdown queries share a snapshot. Multi-assignee joins never inflate task totals. Workload counts distinct open tasks for each eligible member. No time-series or historical snapshot is claimed.

Task moves/reorders and related updates lock the parent board and use transactions. Task movement reindexes source and destination columns; reorder requests must include the exact current child set. Assignments require membership; labels and movement destinations require the same board. Removing membership requires a reviewed transfer of every assignment in that board. It soft-deletes the membership after any required ownership transfer. Account-wide soft deletion uses the same process across all affected projects. Comments remain editable only by their author with current editing permission.

JWTs remain in browser localStorage for compatibility with the original architecture. This carries the usual XSS token-exposure risk. The API uses exact-origin CORS, Helmet, bounded JSON input, validation, password hashing, rate limits, and safe unexpected errors. Only Nginx is exposed locally; its single proxy hop is trusted. Hosting, HTTPS termination, multi-proxy trust and distributed rate limiting require separate deployment work.

## Existing database adoption

The baseline deliberately refuses to run over an existing `users` table. Do not bypass that error without a verified backup and schema comparison.

1. Stop writes and take a database backup using the existing database's connection configuration. Keep the dump outside source control.
2. Restore the backup into a disposable PostgreSQL database. Compare all original tables, columns, nullability, UUID relationships, join tables, unique keys, and delete actions against `backend/src/migrations/1780000000000-Initial.ts`.
3. Check legacy roles and priorities against their allowed values. Resolve invalid values explicitly. Confirm that `activity_logs.cardId` uses the UUID type compatible with `cards.id`.
4. If the schema differs, write and validate an explicit reconciliation migration against the disposable copy. Do not use `synchronize`, wholesale resets, or blind migration faking.
5. Once the original baseline is verified equivalent, record **only** the baseline as already applied, using a reviewed PostgreSQL session inside the database container:

```sql
CREATE TABLE IF NOT EXISTS migrations (
  id serial PRIMARY KEY,
  timestamp bigint NOT NULL,
  name varchar NOT NULL
);
INSERT INTO migrations (timestamp, name)
SELECT 1780000000000, 'Initial1780000000000'
WHERE NOT EXISTS (SELECT 1 FROM migrations WHERE name = 'Initial1780000000000');
```

6. Run `make migrate` against the reviewed local copy. This applies the pending TaskFlow and People migrations, adding status categories, constraints, indexes, the seed manifest, and account lifecycle fields. Test the application against that copy before applying the same reviewed procedure to the retained local database.
7. Owners/admins review custom column categories. Exact names To Do, In Progress, Review, and Done map to todo, active, active, and done; other legacy names default to todo.

The application intentionally has no destructive migration rollback command. Restore a verified backup if reversal is necessary. Existing external schemas have not been assumed compatible.

## Demo and test safety

The demo loader requires all of `NODE_ENV=development`, `DB_HOST=db`, and `DB_NAME=taskflow_dev`. The fixture loader requires `NODE_ENV=test`, `DB_HOST=test-db`, and `DB_NAME=taskflow_test`. Reset additionally requires the exact database-name confirmation. These checks execute in backend code before connection/destructive work, independent of Make.

Demo identities use a fixed UUID namespace, stable emails, and a manifest reference date. The transaction obtains an advisory lock, checks identity conflicts, inserts missing records in relationship order, and preserves records already present. It never truncates the demo database. Restore intentionally deleted demo records by rerunning the seed; edited records are retained. Test reset truncates only the dedicated test database and loads a separate UUID namespace and fixed timestamps.

Database volumes are isolated between `taskflow` and `taskflow-tests`. Tests use one worker; each suite starts with a fixture reload. Running multiple concurrent copies of the same test Compose project is unsupported; use distinct Compose project names if separate CI jobs are added.

## Quality evidence

`make check` builds application/tooling, lints, checks types, and runs Playwright API and Chromium browser tests. GitHub Actions calls the same targets and uploads artifacts even on failure. Reports distinguish actual executed results from planned coverage. No hosted CI execution or production deployment is implied by local validation.

## Dependency audit limitation

The validation audit reports no runtime dependency advisories for the pruned API image and none in the frontend dependency tree. One low-severity development-only advisory remains in esbuild through the existing `tsx` dependency ([GHSA-g7r4-m6w7-qqqr](https://github.com/advisories/GHSA-g7r4-m6w7-qqqr)). It concerns esbuild's development server on Windows. This project runs Linux containers and does not expose that server; `tsx` and esbuild are absent from the API runtime image. A compatible `npm audit fix` did not resolve the advisory. Avoid forcing an incompatible transitive build-tool version solely to suppress this report; revisit when `tsx` supports a patched release.


## People and lifecycle concurrency

See [People management](people.md). Existing board writers and lifecycle operations share a transaction-scoped advisory gate. Account operations additionally lock affected users in ID order, then boards in ID order, re-read permissions and the reviewed assignment set, and commit transfers with deactivation. The gate deliberately serializes writes for this small portfolio application; replacing it with finer locking requires equivalent race tests.

## Workspace UX release

[Workspace contracts](workspace.md) document the new admin and personal routes. WorkspaceService queries the existing schema; no migration or new table is required. Admin metadata capabilities derive from active board memberships. Personal writes use the existing lifecycle advisory gate and write account audit events. Password rotation reuses AuthService session issuance and authentication-version invalidation. Inter 4.1 and its license are vendored locally.
