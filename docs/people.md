# People and account lifecycle

## Roles and visibility

`User.accountRole` is `user` or `global_admin`, independently of each project's owner/admin/member/viewer role. Public registration and account creation always create regular accounts. Only the operator bootstrap command grants global administration.

Global administrators may list all accounts and administer memberships through People. Regular owners/admins see only people associated with projects they manage, including former memberships. Their profile projects, task rows, counts, workload, and activity are restricted to those projects. Members/viewers cannot access People unless they manage a different project.

Global administrators do not bypass ordinary board/task endpoints. Profiles expose assignment-management metadata; board links are shown only when the viewer has an active membership.

## APIs

All endpoints require authentication and reject temporary-password sessions except `/api/auth/me` and `/api/auth/complete-password`.

| Endpoint | Behavior |
|---|---|
| `GET /api/users/projects` | Manageable project options; empty for ordinary members/viewers. |
| `GET /api/users` | People directory: `search`, `status=active\|inactive\|all`, `projectId`, `page`; 20 rows per page. |
| `POST /api/users` | Name, email, avatar color, and `memberships: [{boardId, role}]`; returns credentials once. Owners/admins must choose at least one managed project. |
| `GET /api/users/:id` | Scoped profile, memberships, workload, tasks, recent activity, and global-admin-only account audit. |
| `PATCH /api/users/:id` | Global-admin-only name/email/avatar-color changes. Rejects global role, authentication fields, and unknown fields. |
| `POST /api/users/:id/memberships` | Add/re-enroll an active user in a manageable project with an initial admin/member/viewer role. |
| `GET /api/users/:id/deactivation-preview` | Global-admin-only review of all assignments and owned projects. |
| `POST /api/users/:id/deactivate` | Validate the submitted review, transfer all assignments/ownership, and soft-delete the account and active memberships. |
| `POST /api/users/:id/restore` | Global-admin-only account restoration and new temporary access; no automatic membership restoration. |
| `POST /api/users/:id/reset-password` | Global-admin-only temporary access reset for another active account. |
| `GET /api/boards/:boardId/members/:userId/removal-preview` | Review project-only departure; owner departures require owner or global-admin authority. |
| `DELETE /api/boards/:boardId/members/:userId` | Requires the reviewed transfer body; missing review is rejected even when there are no tasks. |
| `POST /api/auth/complete-password` | Replace a nonexpired temporary password with a different valid password and issue a full session. |

Profile assigned-ticket filters are `projectId`, `taskStatus=todo|active|done`, `priority`, `dueFrom`, `dueTo`, and `tasksPage`. Workload summary follows the project scope, independently of ticket-table status/priority/deadline filters. Task pages contain 20 rows; recent project and account activity are limited to 20 events each. Overdue uses the existing UTC calendar-day calculation.

## Transfer contract

The preview returns `revision`, `user`, `projects`, eligible `candidates`, and every assigned `task`, including completed work. Submission uses:

```json
{
  "revision": "<64-character review fingerprint>",
  "transfers": [{"cardId": "<ticket UUID>", "userId": "<replacement UUID>"}],
  "ownerships": [{"boardId": "<owned-project UUID>", "userId": "<new-owner UUID>"}]
}
```

Each currently assigned ticket and owned project must appear exactly once. Replacements must be different active project members. Existing co-assignees are retained, and an already assigned replacement is not duplicated. Task status and other ticket fields are not changed.

A changed review returns 409 and requires reloading. Invalid replacements or missing/duplicate transfers return 400. The UI offers a default replacement per project and individual overrides, then requires explicit confirmation. No eligible replacement blocks departure until another active member is enrolled.

Account deactivation transfers all affected projects. Project removal transfers only the selected project and leaves account access elsewhere intact. Existing project admins cannot remove the owner. An owner can transfer ownership and leave; a global administrator can transfer an owner's projects during account deactivation. The database permits only one active owner membership per project.

## Persistence and authentication

Users and memberships have nullable `deletedAt` timestamps. Email uniqueness includes inactive accounts. Re-enrollment restores the existing unique membership row with an explicitly selected role. Restoration keeps memberships inactive and leaves transferred work with the replacement users.

Account operations retain audit actor/target IDs, action, timestamp, and non-secret metadata. Assignment and ownership transfers also create project activity. Passwords, temporary passwords, tokens, and hashes are never stored in audit details.

Temporary passwords contain cryptographically random material, are stored only as bcrypt hashes, expire after 24 hours, and grant a restricted 15-minute onboarding token. Successful password setup replaces the hash and invalidates that token. Inactive users cannot authenticate. Deactivation, restoration, password reset, and email changes increment `authVersion`, preventing old tokens from becoming valid again after restoration. Legacy tokens with no version are treated as version zero for migration compatibility.

Historical comments, activity, and task creators explicitly resolve soft-deleted authors. Active-member selectors, board access, member counts, and analytics exclude inactive memberships/accounts.

## Operator setup and compatibility

Run `make migrate`, then `make admin EMAIL=existing@example.com` to promote an existing active account. The migration never promotes accounts by email. Demo seeding explicitly upgrades only its stable fictional administrator identity and adds an inactive former member; repeat seeding preserves user edits and deactivation state.

The membership DELETE contract intentionally changes: callers must preview and submit transfers instead of silently dropping assignments. There is no hard-delete user API and no ordinary API for changing global account roles.
