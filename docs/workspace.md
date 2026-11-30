# Workspace and administration

Workspace navigation separates everyday work from global administration. Project roles and global account roles keep their existing permissions; this release adds no global bypass for boards or settings.

| Route | Audience | Purpose |
|---|---|---|
| `/` | Active users | Existing project analytics and overview |
| `/my-tasks` | Active users | Tasks assigned to the signed-in user in active project memberships |
| `/projects` | Active users | Accessible project cards, name search, recent/name sorting, project creation |
| `/people` | Global administrators and project owners/admins | Existing scoped account directory and lifecycle management |
| `/admin` | Global administrators | Active/inactive account counts, pending password setup, project count, recent account audit |
| `/admin/projects` | Global administrators | Global metadata directory with name/owner filters and pagination |
| `/settings/profile` | Active users | Personal name/avatar color; email remains read-only |
| `/settings/security` | Active users | Current-password verification and password change |
| `/boards/:id/settings` | Project owner/admin | General, People & roles, Labels, Workflow; owner-only Danger zone |

The project directory returns `canOpen` and `canManageSettings` from current project membership. An administrator without membership sees metadata only. Viewer/member memberships allow opening the board, while owner/admin memberships allow settings. Every underlying API still enforces its existing permission checks.

## My Tasks

`GET /api/me/tasks` accepts `view=open|overdue|due-soon|completed`, `projectId`, `search` (literal title search), `priority`, and `page`. User identity always comes from authentication; supplying `userId` is rejected. Only active memberships count, including viewer memberships with read-only task details. Multi-assigned tasks appear once.

Open excludes Done columns. Overdue means an open task dated before today in UTC. Next 7 days includes today and the next six UTC dates, excluding completed work. Completed uses column status category, independent of column names. Counts reflect the selected project, search, and priority. Results use 20-item pages, earliest deadline first with undated tasks last, then urgency and stable creation/ID ordering.

Views and filters live in the URL. Opening a task uses `/boards/:id?task=:taskId` and the existing task dialog. Back to My Tasks restores the originating URL and scroll position. A task from another board cannot open through that board's deep link.

## Board filters and settings

Board filters combine title/label text, one assignee (including Unassigned), priority, label, status category, and due-date preset with AND logic. Due presets are overdue, today, next seven UTC dates, and no date. Removable chips and Clear all expose active filters. Columns remain visible with matching/total counts and empty results.

Any active filter disables card dragging, column dragging, and column position controls. Clear filters to reorder, or use Move in task details with normal edit permissions. Mobile filters open a dialog with Reset and Apply; the same URL state survives refresh.

Project settings use the `tab` query parameter. Workflow reuses existing column APIs for names, colors, status categories, ordering, creation, and confirmed deletion. Owners retain ownership-transfer-and-leave and project deletion controls. Member removal continues through the existing reviewed ticket-transfer dialog, including completed tickets. There are no application-wide parameters in this release.

## Personal account APIs

`PATCH /api/me/profile` accepts only `name` and `avatarColor`; all other fields are rejected. Profile edits are audited.

`POST /api/me/password` accepts `currentPassword` and `password`. New passwords require at least eight characters, uppercase, lowercase, a number, and at most 72 UTF-8 bytes. An incorrect current password returns 400 so the form stays signed in and shows one field error. Successful changes increment the account authentication version and return a fresh session to the current browser; previous tokens are revoked. Failed attempts are rate-limited per account. Temporary onboarding sessions remain restricted to the existing password-setup flow.

## Typography and local guidance

Inter 4.1 is served locally from `frontend/public/fonts/inter/InterVariable.woff2`, preloaded with a system fallback while loading. Source provenance and the SIL Open Font License are included beside it. No external font provider or new runtime dependency is required. Typography uses 400/500/600/700 weights, 16px body text, 14px controls, and 12px secondary metadata, with focus and reduced-motion support.

Repository-local `AGENTS.md` and `.agent-local/skills/` contain implementation guidance and are intentionally excluded by `.gitignore` and `.dockerignore`. Application code, font assets, license, documentation, and tests are versioned.
