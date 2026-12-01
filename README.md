# AttendX – Buildathon Check-in

A QR-based team attendance and project progress system for workshops and buildathons.

- **Teams** scan a QR code at the venue, enter a registered phone number, mark each member Present/Absent, and update their project status (stage, % complete, "fully built" tick). Session type and date are recorded automatically, and the previously submitted abstract is shown, so nothing is typed twice. English / தமிழ் toggle.
- **Admins** see every team, abstract, member and check-in on a live dashboard. They create sessions and QR codes, import teams from CSV, mark attendance manually, and export CSV reports.

```
AttendX/
├── backend/    Express + TypeScript + Prisma (PostgreSQL) API on :5000
├── frontend/   Next.js 16 + React 19 + Tailwind v4 on :3000 (proxies /api → backend)
├── docs/       BUILDATHON_SPEC.md (full spec)
└── AGENTS.md   instructions for AI coding agents (Codex etc.)
```

---

## 1. Install these first

| Tool | Version | Get it |
|---|---|---|
| Node.js | 20.19+ (22 LTS recommended) | https://nodejs.org |
| PostgreSQL | 14+ | https://www.postgresql.org/download/windows/ (remember the password you set for `postgres`) |
| Git | any | https://git-scm.com (only needed to push to GitHub later) |

## 2. Create the database

Open **SQL Shell (psql)** (installed with PostgreSQL), log in as `postgres`, then run:

```sql
CREATE DATABASE attendx;
```

## 3. Backend

```bash
cd backend
npm install
copy .env.example .env        # Windows   (Mac/Linux: cp .env.example .env)
```

Open `backend/.env` and set:

- `DATABASE_URL`: replace the second `postgres` with **your** PostgreSQL password:
  `postgresql://postgres:YOUR_PASSWORD@localhost:5432/attendx?schema=public`
- `JWT_SECRET` and `CHECKIN_COOKIE_SECRET`: any two different long random strings. To generate one:
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

Then:

```bash
npx prisma migrate dev --name init   # creates the tables
npm run seed                         # demo admin + 5 sample teams + 1 open session
npm run dev                          # API on http://localhost:5000
```

Check it at http://localhost:5000/api/health. The seed prints the logins and a check-in link.

| Demo login | Email | Password |
|---|---|---|
| Admin | `admin@attendx.local` | `Admin@123` |
| Volunteer | `volunteer@attendx.local` | `Volunteer@123` |

Sample team phone to try: **0771000001** (Team Nova leader).

## 4. Frontend (in a second terminal)

```bash
cd frontend
npm install
copy .env.example .env.local   # Windows   (Mac/Linux: cp .env.example .env.local)
npm run dev
```

Open http://localhost:3000. Use **Admin panel → Sessions & QR → Show QR**, then open the link (or scan it) to try the team flow.

## 5. Testing on your phone (same Wi-Fi)

1. Find your laptop's IP: run `ipconfig` and look for **IPv4 Address**, e.g. `192.168.1.10`.
2. On the laptop, open the admin panel at `http://192.168.1.10:3000/admin` (not `localhost`). The QR code then contains that address.
   You can also type the address into the **Base URL** box on the QR page, or set `NEXT_PUBLIC_APP_URL=http://192.168.1.10:3000` in `frontend/.env.local`.
3. Scan the QR with the phone's normal camera app.
4. If the phone can't connect, allow **Node.js** through Windows Firewall (Private networks).

> The in-page "Open camera scanner" button only works over HTTPS (a browser rule). Over plain `http://` on Wi-Fi, scan with the phone camera app. Once the site is deployed with HTTPS, both work.

## 6. Workshop day checklist

1. **Before the day:** Admin → Teams → **Import CSV** (download the template first). Fix any rows it flags, then confirm.
2. Admin → Staff: add volunteer accounts for the help desk.
3. Admin → Sessions & QR → **New session** (First Session, today's date, optional open/close times).
4. **Show QR → Projector mode** on the venue screen.
5. Watch the **Dashboard** and the **Attendance** page. They update live. "Not checked in" teams are listed first.
6. Team with no phone? Attendance page → **Mark manually**.
7. When check-in time is over, **Close session**. Repeat steps 3–6 for the Second Session.
8. Export **Attendance CSV** and **Project progress CSV** (they open fine in Excel, including Tamil names).
9. If the QR gets shared outside the venue, press **Regenerate**. The old QR stops working.

For a smooth event day, run production mode instead of dev mode:

```bash
cd backend  && npm run build && npm start
cd frontend && npm run build && npm start
```

## 7. Useful commands

| Where | Command | What it does |
|---|---|---|
| backend | `npm run dev` | API with auto-reload |
| backend | `npm test` | unit tests (vitest) |
| backend | `npm run typecheck` | TypeScript check |
| backend | `npx prisma studio` | browse/edit the database in the browser |
| backend | `npm run db:reset` | ⚠ wipe the DB, re-run migrations and seed |
| frontend | `npm run dev` / `npm run build` / `npm run lint` | dev server / production build / lint |

## 8. How it works (short)

- **Check-in identity:** the QR holds a random session token. Phone lookup shows a masked team preview. After "Yes, this is my team", the server sets a signed httpOnly cookie (15 min) holding the team id. Submit reads the team from that cookie, never from the request body. Re-submitting in the same session updates the record instead of duplicating it. Everything is saved in one DB transaction and logged in `AuditLog`.
- **Phones** are normalized to `+947XXXXXXXX` (accepts `07…`, `7…`, `947…`, `+947…`). A phone can belong to only one member.
- **Security:** rate limits on lookup/submit/login, zod validation on every endpoint, helmet, bcrypt passwords, httpOnly cookies, CSV formula-injection escaping. Roles: ADMIN (everything) and VOLUNTEER (view + manual attendance).
- **Live updates:** Socket.IO on the backend (port 5000), for logged-in staff only. If port 5000 isn't reachable, the pages still work; just refresh.
- **Prisma:** uses the Rust-free client (`engineType = "client"` + `@prisma/adapter-pg`), so no native query-engine binary is needed at runtime.

## 9. API summary

Public: `GET /api/public/sessions/:token` · `POST /api/public/checkin/lookup` · `POST /api/public/checkin/confirm` · `GET /api/public/checkin/team` · `POST /api/public/checkin/submit` · `POST /api/public/checkin/exit`

Admin (cookie JWT): `auth/login|logout`, `me`, `users`, `dashboard`, `teams` (+ `members`, `import`, `import/confirm`), `sessions` (+ `regenerate-token`, `qr.png`, `attendance`, `teams/:teamId/attendance`), `export/attendance.csv`, `export/progress.csv`. All are under `/api/admin/…`. See `backend/src/routes/admin.ts`.

Responses: `{ success: true, data }` or `{ success: false, error: { code, message } }`.

## 10. Putting it on GitHub (when you're ready)

Create an **empty** repo on GitHub (no README), then from the `AttendX` folder:

```bash
git init
git add .
git commit -m "AttendX buildathon check-in"
git branch -M main
git remote add origin https://github.com/<your-username>/<repo-name>.git
git push -u origin main
```

`.gitignore` already excludes `node_modules`, `.env` files and build output. Never commit real `.env` files.

## 11. Deploying (optional)

- **Database:** Supabase or Neon (free Postgres). Put its connection string in `DATABASE_URL`, then run `npx prisma migrate deploy` and `npm run seed`.
- **Backend:** Render or Railway. Build `npm install && npx prisma generate && npm run build`, start `npm start`. Set every variable from `.env.example`, with `NODE_ENV=production` and `FRONTEND_URL=https://your-frontend-domain`.
- **Frontend:** Vercel. Set `BACKEND_URL=https://your-backend-domain` and `NEXT_PUBLIC_SOCKET_URL=https://your-backend-domain`.
- With HTTPS, cookies are sent as `Secure` automatically (when `NODE_ENV=production`).
- Live updates use the admin cookie, which belongs to the frontend's domain. If the backend is on a different domain, live updates turn off (the dashboard shows "Offline") and staff refresh to see new check-ins. Everything else still works. To keep live updates, serve both under one domain (e.g. `app.example.com` and `api.example.com` with a shared cookie domain) or run both on one server.
