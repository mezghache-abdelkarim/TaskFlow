# Local validation — 2026-11-28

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
