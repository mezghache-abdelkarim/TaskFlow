# Local validation — 2026-11-29

The People/account-lifecycle feature was validated locally in Docker. Hosted GitHub Actions and production deployment were not executed.

| Check | Result |
|---|---|
| API regression suite | 23 Playwright tests passed |
| Chromium browser suite | 12 Playwright tests passed |
| Backend and frontend builds | Passed |
| Backend and frontend lint and TypeScript checks | Passed |
| Migration on the retained local demo database | Passed without resetting project/task data |
| Test migrations and maintenance guards | Passed |
| Operator global-admin bootstrap | Passed for the existing fictional demo administrator |
| Demo data | 12 accounts: 11 active and 1 inactive; 1 active global administrator; 5 projects and 100 tasks retained |
| Screenshots | People directory and profile captured and visually inspected; existing screenshots refreshed |
| Whitespace validation | `git diff --check` passed |

New API coverage includes global/project permission separation, scoped counts and hidden-project isolation, account creation, first-login password setup and expiry, session invalidation, strict identity updates, completed/shared-ticket transfers, stale-review rejection, invalid-recipient rollback, concurrent assignment/deactivation, project-only removal, ownership transfer, preserved inactive authors, restoration without memberships or reclaimed work, and rejection of unreviewed/hard deletion.

New browser coverage includes People/profile navigation, account creation and identity editing, a separate user completing password setup, scope restrictions, completed-ticket transfer confirmation, restoration, and mobile layout. The earlier Kanban/auth/dashboard suite continues to pass.

Existing dependency-audit limitations remain documented in architecture.md; no new dependencies were introduced for People management. Test HTML/JUnit reports and failure artifacts are generated in the existing ignored report directories.

## Earlier baseline validation — 2026-11-28

This record describes checks executed in the supplied workspace. It does not claim a hosted GitHub Actions run or production deployment.

| Check | Result |
|---|---|
| Main and isolated-test Compose configuration | Valid |
| Frontend TypeScript/Vite build | Passed in Docker |
| Backend TypeScript build | Passed in Docker |
| Frontend and backend ESLint | Passed in Docker |
| Frontend and backend explicit TypeScript checks | Passed in Docker |
| `make check` | Passed: 11 Playwright API tests and 8 Chromium E2E tests |
| Fresh test database migrations | Passed |
| Migration rerun | No pending migrations; passed |
| Test seed repeated / missing record repaired | Passed without duplicate counts |
| Existing seeded task edit preserved | Passed |
| Production, unexpected-host, and reset-confirmation guards | Passed |
| Actual production-mode seed invocation | Rejected before database access, expected exit code 1 |
| Demo seed repeated twice | Passed |
| Demo database counts | 11 users, 5 projects, 100 tasks, 150 comments, 30 checklists, 10 labels, 200 activities |
| Demo screenshots | Captured with Chromium; overview and board visually inspected |
| API runtime dependency audit | No advisories reported |
| Frontend dependency audit | No advisories reported |
| Backend development dependency audit | One low-severity esbuild advisory; see architecture documentation |

The API suite verifies exact fixture analytics, inclusive date boundaries, empty projects, distinct multi-assignee totals, isolated projects, invalid/expired authentication, all access personas, foreign references, malformed ordering, task/checklist/comment CRUD, category-based completion, and membership removal.

The browser suite verifies inline invalid-login errors, exact dashboard values and filters, project/task creation, task assignment/priority/deadline/label edits, comments/checklists, completion without dragging, actual pointer dragging with persistence/cancellation, viewer restrictions, dialog focus trapping/restoration, responsive mobile layout, and failed-request recovery.

Reports are generated under `playwright-report/api` and `playwright-report/e2e`; JUnit and failure artifacts are generated under `test-results`. These generated files are ignored by Git and can be recreated with the documented Make targets. Git history was unavailable in the supplied workspace, so no commit or upstream revision is claimed.
