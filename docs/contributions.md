# Contribution record

This document describes the source changes in this TaskFlow implementation, not the historical authorship of the original repository. The supplied workspace had no usable Git history, upstream remote, or upstream commit identifier.

## Inherited from the original project

- React/TypeScript SPA, Express/TypeScript service architecture, PostgreSQL/TypeORM entities.
- JWT authentication, bcrypt passwords, registration/login forms, protected routes.
- Boards, customizable columns, drag-and-drop cards/columns, tasks, priorities, deadlines, and assignments.
- Membership roles, labels, comments, checklists, and activity storage.
- Zustand stores, Tailwind components, initial Dockerfiles/Nginx configuration, and demonstration data approach.

Original-source credit: [aaweb.tech](https://aaweb.tech). The original README and license text are retained.

## TaskFlow changes in this implementation

- People directory, scoped user profiles, global account administration, temporary-password onboarding, audited identity changes, and account restoration.
- Transactional all-ticket and ownership transfers before soft account deletion or project removal; inactive memberships and preserved historical authorship.
- TaskFlow SVG identity, responsive sidebar, modernized shared styles, and a productivity overview.
- Explicit column status categories, permission-scoped analytics, creation-date/project filters, workload and progress calculations.
- Repairs to viewer authorization, foreign-board resource handling, member IDs, label/column client URLs, and task activity filtering.
- Transactional task ordering, assignment cleanup after member removal, card metadata, visible request failures, drag cancellation, and failed-move recovery.
- Accessible dialog focus handling, keyboard menus and ordering, input labels, reduced motion, and read-only task controls.
- Explicit migrations, readiness dependencies, private configuration generation, local-only maintenance guards, and repeatable demo/test data.
- Docker-based Make tooling, isolated Playwright API/E2E suites, GitHub Actions configuration, and updated documentation.
- Compatible dependency security updates; Zod 4 replaces Zod 3 to address the reported validation-library advisory, preserving the validation approach.

This implementation was completed with AI assistance. A portfolio author should describe their own review, design decisions, testing, and subsequent work accurately; the existence of these changes does not establish sole human authorship.

## Workspace UX release

Added a global administration overview and metadata directory, My Tasks with deadline views and task return context, searchable project cards, tabbed project settings including workflow controls, personal profile/security settings, and URL-backed board filters that disable drag while active. Reused existing People, lifecycle transfers, task dialogs, and column APIs. Self-hosted Inter 4.1 includes its original license. See [workspace contracts](workspace.md).
