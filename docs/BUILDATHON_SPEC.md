# Buildathon Check-in & Progress Module: Spec

## 1. Context
We are running a workshop / buildathon with 30–100 teams of 5–6 members each.
At the venue:
- Teams mark attendance quickly (under 60 seconds per team).
- Teams update their current project status.
- Organizers (admins) see live check-in status, all teams, abstracts and project
  progress in one place.

Many users are on cheap Android phones with weak mobile data.

## 2. Team check-in flow (no account, no password)
1. The admin projects a QR code at the venue.
2. The team leader scans it with the phone camera, which opens `/checkin?s=<sessionToken>`.
   The page also has an in-page "Scan QR" button (html5-qrcode) as a fallback.
3. Validate the session token:
   - invalid → "Invalid QR code"
   - inactive / expired → "This check-in session is closed"
   - not started yet → "Check-in opens at HH:MM"
4. Ask: "Enter your registered phone number".
5. The backend finds the team the phone belongs to (the leader OR any member).
   - Not found → "This number is not registered. Contact the organizers."
   - Found → show a masked confirmation: "Team: <name>, Leader: K***n. Is this your team?"
   - On confirm → set a signed httpOnly cookie (15 min) holding `{ teamId, sessionId }`.
6. The team page is pre-filled from the DB, so nothing is retyped:
   - team name, project title, leader, track
   - the previously submitted abstract (read-only, expandable)
   - product details (editable)
   - the member list (5–6), each with name and reg no.
7. Attendance: a Present/Absent toggle per member, defaulting to Present.
   Session type, date and time are stored automatically. A live counter shows "5 / 6 present".
8. Project status:
   - checkbox "Project fully built" (when ticked, stage is set to Completed automatically)
   - stage dropdown: Idea → Design → Development → Testing → Completed
   - completion % slider (0–100, step 10)
   - note "What's done / what's pending" (max 500 chars)
   - optional demo URL and repo URL (validated)
9. Review screen → Submit → success screen with a summary and timestamp.
10. A re-submission in the same session UPSERTs the record, shows "Updated at HH:MM", and is logged.

Routes: `/checkin`, `/checkin/team`, `/checkin/review`, `/checkin/success`.

## 3. Admin panel (JWT; roles ADMIN and VOLUNTEER)
- **Auth**: `/admin/login`, JWT in an httpOnly cookie, logout, protected routes.
  ADMIN has full access. VOLUNTEER can view and do manual attendance only.
- **Dashboard** `/admin`: session selector; cards for total teams, checked in,
  not checked in, present, absent, attendance % and fully-built count;
  charts for present vs absent (donut), stage distribution (bar) and
  check-ins over time (line). Live updates via Socket.IO.
- **Sessions** `/admin/sessions`: create with name, type (FIRST|SECOND), date,
  start/end time and an active toggle. Each session gets a random 24+ character token.
  The QR page has a large QR, projector/fullscreen mode, Download PNG, and
  "Regenerate token" (the old QR stops working immediately). Sessions can be opened and closed.
- **Teams** `/admin/teams`: search; filter by stage, fully-built and checked-in;
  sort; paginate. Teams and members support CRUD, setting the leader, and a
  max of 6 members. CSV bulk import shows a preview and row-level errors
  before anything is saved. A CSV template can be downloaded.
  CSV columns: `teamName, projectTitle, track, abstract, memberName, phone, regNo, isLeader`.
- **Team detail** `/admin/teams/[id]`: all info, the abstract, product details,
  stage, %, links, notes, attendance history per session, and a change log.
- **Attendance** `/admin/sessions/[id]/attendance`: per team, members with
  status and check-in time. Teams that have not checked in are highlighted.
  Manual override records the source as ADMIN. CSV export is available.

## 4. Data model (Prisma)
- `User`: id, name, email (unique), passwordHash, role (ADMIN|VOLUNTEER), createdAt
- `Team`: id, name (unique), projectTitle, track, abstract, productDetails,
  currentStage (enum), isFullyBuilt, completionPercent, progressNote,
  demoUrl, repoUrl, createdAt, updatedAt
- `TeamMember`: id, teamId, name, phone (unique, normalized), regNo, isLeader, createdAt
- `AttendanceSession`: id, name, type (FIRST|SECOND), date, startsAt, endsAt,
  token (unique), isActive, createdAt
- `TeamCheckin`: id, sessionId, teamId, submittedByPhone, source (QR|ADMIN),
  submittedAt, updatedAt, with `@@unique([sessionId, teamId])`
- `Attendance`: id, sessionId, teamId, memberId, status (PRESENT|ABSENT),
  markedAt, with `@@unique([sessionId, memberId])`
- `AuditLog`: id, actorType (TEAM|ADMIN), actorId, action, entity, entityId,
  before (Json), after (Json), createdAt

Add indexes on phone, token, teamId and sessionId. The check-in submit runs in
ONE Prisma transaction covering checkin, attendance, team status and the audit log.

## 5. API
Public (rate limited):
- `GET  /api/public/sessions/:token`
- `POST /api/public/checkin/lookup` `{ token, phone }`
- `POST /api/public/checkin/confirm`: sets the signed cookie
- `GET  /api/public/checkin/team`: reads from the cookie
- `POST /api/public/checkin/submit` `{ attendance[], productDetails, currentStage,
  isFullyBuilt, completionPercent, progressNote, demoUrl, repoUrl }`.
  The team identity comes from the cookie, never from the request body.

Admin (JWT):
- `POST /api/admin/auth/login`, `POST /api/admin/auth/logout`, `GET /api/admin/me`
- CRUD `/api/admin/teams`, `/api/admin/teams/:id/members`, `/api/admin/sessions`
- `POST /api/admin/sessions/:id/regenerate-token`
- `GET  /api/admin/sessions/:id/qr.png`
- `GET  /api/admin/sessions/:id/attendance`
- `PUT  /api/admin/sessions/:id/teams/:teamId/attendance` (manual override)
- `GET  /api/admin/dashboard?sessionId=`
- `GET  /api/admin/export/attendance.csv?sessionId=`, `GET /api/admin/export/progress.csv`
- `POST /api/admin/teams/import` (preview), `POST /api/admin/teams/import/confirm`
- `GET  /api/health`

Socket.IO: the server emits `checkin:updated` `{ sessionId, teamId }` to an admin room after each submit.

## 6. Security rules
- Phone normalization (Sri Lanka): accept `07XXXXXXXX`, `7XXXXXXXX`, `947XXXXXXXX`
  and `+947XXXXXXXX`, store as `+947XXXXXXXX`, and reject anything else.
- Rate limits: lookup 5/min per IP, submit 10/min per IP, admin login 5 per 15 min.
- Never return other members' full phone numbers on the public side.
- Submit re-validates that the session is active and inside its time window.
- zod on every endpoint, with max lengths and sanitized text.
- helmet; CORS restricted to `FRONTEND_URL`; httpOnly, secure, sameSite cookies.
- `.env.example`: `DATABASE_URL, JWT_SECRET, CHECKIN_COOKIE_SECRET, FRONTEND_URL, PORT`.

## 7. UX
- Check-in: mobile-first, works at 360px wide, tap targets at least 44px,
  light on JS so it works on slow 3G.
- Loading, empty, error and success states on every screen.
- The submit button is disabled while saving. On network failure, keep the form data and show "Retry".
- English and Tamil labels with a toggle, using a simple dictionary so more languages are easy to add.
- Admin: sidebar layout, responsive tables, toasts, and confirm dialogs for delete and regenerate.
- Accessible: labels, keyboard navigation, contrast.

## 8. Edge cases
- The same phone in two teams → blocked at import and in admin edit.
- A team with fewer than 5 or more than 6 members → warning in admin.
- The session closes mid-form → a friendly error on submit.
- The token is regenerated mid-event → the old QR shows "closed".
- Two devices submit at the same time → last write wins, and both are logged.
- Second Session without First → allowed, but flagged in admin.

## 9. Phases
| # | Scope | Done when |
|---|---|---|
| 1 | Prisma schema, migration, seed (1 admin, 1 volunteer, 5 teams × 5–6 members, 1 active session) | `prisma migrate dev` and the seed run cleanly |
| 2 | Backend utils, middleware (auth, rate limit, validate, errors) and the public check-in API | lookup, confirm and submit work via curl |
| 3 | Admin API: auth, teams, members, sessions, QR, attendance, dashboard, export, import | every endpoint is testable via curl |
| 4 | Frontend check-in flow | the full flow works on a phone over LAN |
| 5 | Admin panel UI | every admin page works against the real API |
| 6 | Socket.IO live updates and Recharts charts | the dashboard updates without a refresh |
| 7 | Tests: phone normalize, validators, lookup/submit/upsert (Jest + Supertest) | `npm test` passes |
| 8 | README: setup, env, seed, a "workshop day" checklist, deployment (Vercel / Render or Railway / Supabase or Neon) | a new dev can run it from the README |

## 10. Out of scope (for now)
Judging/scoring, OTP SMS, student accounts and email notifications.
Keep the structure easy to extend.
