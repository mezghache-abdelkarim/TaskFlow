# TaskFlow

A focused project workspace for teams: organize tasks on customizable Kanban boards, collaborate through comments and checklists, and understand progress through permission-aware analytics.

TaskFlow is a portfolio enhancement of an existing Task Management Board codebase credited to [aaweb.tech](https://aaweb.tech). The original Kanban, authentication, and collaboration features are retained. See [contributions](docs/contributions.md) for the distinction between inherited functionality and this implementation.

## Screenshots

![TaskFlow overview](screenshots/taskflow-overview.png)
![TaskFlow Kanban](screenshots/taskflow-board.png)
![TaskFlow task details](screenshots/taskflow-task.png)
![TaskFlow people](screenshots/taskflow-people.png)
![TaskFlow user profile](screenshots/taskflow-profile.png)
![TaskFlow administration](screenshots/taskflow-admin.png)
![TaskFlow My Tasks](screenshots/taskflow-my-tasks.png)
![TaskFlow project settings](screenshots/taskflow-project-settings.png)

Run `make screenshots` against the running seeded demo to refresh these images.

The original screenshots remain in `screenshots/01.png` through `03.png`; the new screenshots are captured from the running demo, not mockups.

## Features

- Projects represented by boards, with a project team and owner/admin/member/viewer permissions.
- Custom columns categorized as To do, Active, or Done, independently of their display names and positions.
- Task and column drag-and-drop, keyboard ordering, and a task move menu.
- Task descriptions, four priorities, due dates, multiple assignees, board-scoped labels, comments, checklists, and activity history.
- JWT registration/login, current-user lookup, protected routes, password hashing, and validation.
- People directory and profiles, scoped membership/workload views, managed account creation, and mandatory first-login password setup.
- Global account administration with audited edits, access resets, restoration, and soft deletion after reviewed ticket and ownership transfers.
- Overview with totals, completed/active/overdue counts, completion rate, status/priority distributions, member workload, and project progress.
- Project and creation-date filters, responsive navigation, accessible dialogs, loading/empty/error states, and failed-move recovery.

Inviting a member adds an **already registered account** by email; no email service is required. Roles belong to projects. Global administrators manage account identity and lifecycle through People. They still need project membership to open ordinary boards. There is no separate reusable-team hierarchy.

- My Tasks across active projects, with deadline views, URL filters, and task deep links.
- Global admin overview and project metadata directory with membership-based access capabilities.
- Searchable project directory, tabbed project settings, personal profile/security, and combined board filters.
- Self-hosted Inter typography, mobile filter dialogs, and filter-aware drag controls.

See [Workspace and administration](docs/workspace.md) for routes, permissions, filter semantics, and personal APIs.

## Stack and architecture

| Layer | Technologies |
|---|---|
| UI | React 19, TypeScript, Vite, Tailwind CSS 4, React Router, Zustand, dnd-kit, Lucide |
| API | Node.js 24, Express 5, TypeORM, Zod, bcrypt, JWT, Helmet, express-rate-limit |
| Storage | PostgreSQL 16, explicit TypeORM migrations |
| Runtime | Docker Compose, Nginx reverse proxy |
| Quality | ESLint, TypeScript, Playwright API and Chromium E2E tests, GitHub Actions |

```mermaid
flowchart LR
  Browser -->|localhost:3003| Nginx
  Nginx -->|/api| Express
  Express --> Services
  Services --> TypeORM
  TypeORM --> PostgreSQL
  Migrations --> PostgreSQL
```

The frontend and backend retain their existing separate package structure. [Architecture documentation](docs/architecture.md) describes data access, metric calculations, migrations, safety boundaries, and test fixtures.

## Run locally

Install **Docker with Docker Compose** and **GNU Make**. Host Node.js and PostgreSQL are not required.

```sh
make setup
```

Setup preserves an existing `.env`; otherwise it creates one with random database and JWT secrets, builds the application/tooling, migrates a local database, starts the app, and loads demo data.

Open [TaskFlow](http://localhost:3003). Only the frontend is published, bound to loopback. The API and PostgreSQL remain internal. Database data persists in the Compose volume when stopping the app.

If port 3003 is unavailable, update `FRONTEND_PORT` and the matching `CORS_ORIGIN` in `.env` before starting.

### Environment variables

`.env` is ignored. `.env.example` intentionally contains no usable secrets. `make setup` generates them; if configuring manually, provide a password of at least 12 characters and a JWT secret of at least 32 characters.

| Variable | Local default / purpose |
|---|---|
| `NODE_ENV` | `development`; demo/reset operations reject production. Runtime images may be compiled without setting production mode locally. |
| `DB_NAME` | `taskflow_dev`; maintenance is restricted to this exact local database. |
| `DB_USER` | `taskflow` |
| `DB_PASS` | Generated locally; PostgreSQL initialization password. |
| `JWT_SECRET` | Generated locally; do not reuse demo secrets for deployment. |
| `FRONTEND_PORT` | `3003`, loopback only. |
| `CORS_ORIGIN` | `http://localhost:3003`; comma-separated exact allowed origins. |

Container-only configuration sets `DB_HOST=db`, `DB_PORT=5432`, API `PORT=3000`, and `TRUST_PROXY=1` for the single Nginx proxy. Test Compose defines its own isolated values. Changing an initialized PostgreSQL volume's password requires changing the database password too; editing `.env` alone does not rotate it.

## Commands

All application commands execute in Docker containers through Compose. The setup bootstrap uses a disposable Node container before Compose can read its required secrets.

| Command | Purpose |
|---|---|
| `make help` | Show available commands. |
| `make setup` | Generate configuration, build, start, migrate, and seed locally. |
| `make run` | Start the app and open a persistent tmux split: shell beside live logs. |
| `make up` / `make down` | Start/stop; preserve database volumes. |
| `make build` | Build application and tooling images using lockfiles. |
| `make restart` | Restart the existing API/frontend containers. |
| `make logs` / `make ps` | Follow logs / inspect service status. |
| `make migrate` | Apply pending database migrations. |
| `make admin EMAIL=user@example.com` | Grant global administration to an existing active account through the operator CLI. |
| `make seed` | Insert missing demo records without replacing user edits. |
| `make seed-test` | Reset deterministic fixtures in `taskflow_test` only. |
| `make reset-db` | Prompt for `taskflow_dev` before resetting local development data. |
| `make test` | Run API and E2E suites with separate fixture preparation. |
| `make test-api` / `make test-e2e` | Run the corresponding Playwright project. |
| `make lint` / `make typecheck` | Non-rewriting source checks. |
| `make check` | Build, lint, typecheck, API tests, and browser tests. |
| `make clean` | Stop stacks and remove generated artifacts; retain database volumes. |

For a terminal that stays open with a shell and live service logs side by side, install **tmux** on the host and run:

```sh
make run
```

Click a pane to select it, or use `Ctrl+b` then an arrow key. Detach with `Ctrl+b` then `d`; TaskFlow and the terminal session keep running. Run `make run` again to return to the same workspace. If a logs pane exits, it stays visible; run `make logs` from the shell pane to resume logs. `make down` stops the application without closing your terminal session.

After source or dependency changes, use `make build` followed by `make up`; containers run compiled source. `make restart` does not rebuild images.

For a deliberate noninteractive local reset:

```sh
make reset-db CONFIRM_DATABASE=taskflow_dev
make seed
```

Reset drops the local schema. It never runs automatically. Independent backend guards reject unexpected database hosts, names, and environments before seeding or resetting. Do not point local maintenance tools at a production service.

## Migrations and demonstration data

Synchronization is disabled in every environment. A one-shot migration service must succeed before the API starts. API startup never seeds the database.

A fresh database uses the baseline followed by the TaskFlow migration. **Existing pre-migration databases need a backup and baseline review**; follow [the adoption procedure](docs/architecture.md#existing-database-adoption). Do not reset an existing database to avoid migration review.

`make seed` loads 11 active fictional users plus one inactive former member, 5 project boards, 20 columns, 100 tasks, 150 comments, 30 checklists, 90 checklist items, 10 labels, and 200 activity records. Deterministic IDs and a persistent reference date make repeat runs idempotent. It preserves existing seed records and user edits, inserts missing records transactionally, and aborts on account identity conflicts.

### Development-only demo accounts

Password for all demo accounts: **`TaskFlowDemo123!`**.

| Account | Project persona |
|---|---|
| `admin@example.com` | Global account administrator and board administrator across demo projects |
| `alex@example.com` | Project manager; owner of three projects |
| `sam@example.com` | Project manager; owner of two projects |
| `jordan@example.com`, `riley@example.com`, `casey@example.com`, `avery@example.com`, `jamie@example.com`, `drew@example.com`, `skyler@example.com` | Team members |
| `quinn@example.com` | Viewer |

These accounts are for a local demonstration only. `admin@example.com` has global account administration; other accounts have only project roles. Due dates and creation history are relative to the first demo seed; rerunning a seed does not move dates forward.

## People, account access, and departure transfers

**People** appears in the sidebar for global administrators and project owners/admins. Owners/admins see profiles, memberships, assigned tickets, workload, and activity only for projects they manage. Global administrators can manage all accounts and memberships, but opening a board still requires project membership.

- Owners/admins can create users directly into managed projects. Global administrators may also create accounts without a project.
- Only global administrators edit existing account names, emails, and avatar colors, or reset/restore/deactivate accounts.
- A generated temporary password is shown once, expires after 24 hours, and must be replaced at first login. Share credentials privately; no email delivery is configured.
- Deactivation is **soft deletion only**. Review every currently assigned ticket, including completed tickets, select replacements, transfer project ownership where necessary, and confirm. Missing or stale transfers are rejected without partial changes.
- Project-member removal uses the same review, scoped to that project. Owners can transfer ownership and leave; project admins cannot remove the owner.
- Shared-task replacements preserve other assignees and avoid duplicate assignments. Original creators, comments, and activity authors remain unchanged.
- Restoring an account issues fresh temporary access; project memberships remain inactive and transferred tickets are not reclaimed. Re-enrollment is explicit.
- Global administrators cannot deactivate themselves. Access resets invalidate existing sessions; ask another global administrator to reset your own access.

For an existing non-demo installation, after migrating, bootstrap the first global administrator using an existing active account:

```sh
make admin EMAIL=your-existing-account@example.com
```

This is an operator command, not a public registration option. Migrations default existing users to regular accounts and preserve their project roles. The demo seed grants global administration only to the known fictional `admin@example.com` identity. `former@example.com` illustrates an inactive account and cannot log in.

See [People API and lifecycle details](docs/people.md) for endpoint contracts, transfer concurrency, and audit rules.

## Analytics semantics

Filters select tasks **created** during the inclusive UTC calendar-date range. Metrics show their **current** state, not a historical snapshot.

- Total: distinct tasks visible through project membership.
- Completed/active/to do: the task's column category; renaming or moving a column does not redefine its category.
- Overdue: noncompleted tasks whose due-date day is before the current UTC day; a task due today is not overdue.
- Completion rate: completed / total × 100, rounded to one decimal; zero for empty datasets.
- Workload: open assigned tasks per current member. A shared task counts for each assignee; overall task counts remain distinct. Unassigned work has its own row.
- Project progress uses the same project/date cohort and includes empty accessible projects.

All aggregate queries apply membership restrictions. A selected inaccessible project returns 403. Missing/reversed/invalid date pairs return 400.

## Testing and CI

```sh
make check
```

Tests run without external application services. A separate Compose project contains `test-db`, migrations, API, frontend, and a Playwright browser container. It has no published ports and uses its own volume. Fixture reset is confined to that database. Test time for analytics is fixed at `2026-06-15T12:00:00Z`; development/production never use that clock.

API tests cover authentication, input validation, roles, project isolation, assignment/label boundaries, member removal, comments/checklists, ordering, and exact analytics values. Browser tests cover login, filters, project/task creation, task completion, real pointer dragging/cancellation, failed-move recovery, read-only viewers, keyboard dialogs, and mobile layout.

Reports appear under `playwright-report/api` and `playwright-report/e2e`; JUnit and failure screenshots/videos/traces appear under `test-results`. Open the HTML reports locally. Tests use one worker because fixtures are shared; API and E2E targets reload fixtures independently.

The [GitHub Actions workflow](.github/workflows/check.yml) builds from lockfiles, lints, checks TypeScript, migrates, runs both suites, uploads evidence, and tears down its isolated database. Deployment automation is intentionally absent. Local checks do not imply a hosted GitHub Actions run has occurred. See [executed local validation](docs/validation.md) for the current evidence.

## Credits, contributions, and license

Built upon an original idea and codebase from [aaweb.tech](https://aaweb.tech). The [original README](docs/original-readme.md) is preserved for provenance. [Contributions](docs/contributions.md) separates inherited functionality from the TaskFlow changes; repository history was not available to establish an upstream commit or individual historical authorship.

The [original license text](LICENSE), including its copyright, disclaimer, and commercial-attribution clause, is preserved. This license includes an attribution clause and should not be represented as unmodified standard MIT.

Known verification limits and the remaining development-only dependency advisory are documented in [architecture and maintenance](docs/architecture.md). A deployed production environment and hosted CI execution are outside this local implementation.
