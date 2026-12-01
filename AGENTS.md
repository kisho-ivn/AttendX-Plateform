# AGENTS.md — AttendX

Instructions for AI coding agents (Codex, etc.) working in this repository.

## Project
AttendX is a QR-based student attendance and project progress system.
The current focus is the **Buildathon Check-in module**. Its full spec is in
`docs/BUILDATHON_SPEC.md`. Read that file before starting any task.

## Stack (do not swap or add alternatives without asking)
- Frontend: Next.js 16 (App Router), React 19, Tailwind CSS v4, TypeScript (`frontend/`)
- Backend: Node.js + Express.js + TypeScript (`backend/`)
- Database: PostgreSQL + Prisma
- Auth: JWT (admins only) + bcrypt
- QR: `qrcode` (generate), `html5-qrcode` (scan)
- Realtime: Socket.IO | Charts: Recharts | Validation: zod
- Tests: vitest (backend)
- Prisma 6 with the Rust-free client (`engineType = "client"` + `@prisma/adapter-pg`); schema at `backend/prisma/schema.prisma`

## Folder structure
```
frontend/src/app/            # Next.js routes (checkin/*, admin/*)
frontend/src/components/
frontend/src/lib/            # api client, helpers
backend/src/index.ts
backend/src/routes/
backend/src/controllers/
backend/src/services/        # business logic (no Express objects here)
backend/src/middleware/      # auth, rateLimit, errorHandler, validate
backend/src/validators/      # zod schemas
backend/src/utils/           # phone normalize, token gen
backend/src/lib/              # prisma client, socket.io
backend/prisma/               # schema.prisma, seed.ts, migrations
docs/
```
If code for a model, route or auth already exists, extend it. Do not create duplicates.

## Commands
Backend (`cd backend`):
- `npm run dev` runs the API on http://localhost:5000 (health: `/api/health`)
- `npx prisma migrate dev` / `npx prisma generate` / `npm run seed`
- `npm test`
- `npm run typecheck` for the type check

Frontend (`cd frontend`):
- `npm run dev` runs on http://localhost:3000
- `npm run lint`
- `npx tsc --noEmit`

If a script is missing from package.json, add it.

## Status
All 8 phases in `docs/BUILDATHON_SPEC.md` are implemented. New work = bug fixes or new features on top.
Next.js 16 differs from older versions: read `frontend/AGENTS.md` and `frontend/node_modules/next/dist/docs/` before changing frontend code.
Cache Components is on: client components that use `useSearchParams`/`useParams` must sit inside `<Suspense>`.

## Working rules
1. Work on **one phase at a time** (phases are listed in `docs/BUILDATHON_SPEC.md`).
   Do not start the next phase unless asked.
2. Before coding, state a short plan: which files you will add or change.
3. When you finish, run the type check, lint and tests for whatever you touched,
   and fix any failures.
4. End each task with a summary: files changed, how to test it manually,
   and anything left open.
5. No TODOs, mock data or placeholder logic in production code
   (the seed script is the exception).
6. Ask before adding any npm dependency that is not in the stack list.
7. Never commit `.env` files or secrets. Keep `.env.example` up to date.
8. Never touch `node_modules/`, `.next/`, `dist/` or the generated Prisma client.

## Code style
- TypeScript strict mode. No `any` unless it is unavoidable and has a comment.
- Controllers stay thin: they call services, and services call Prisma.
- Every endpoint validates input with zod through the `validate` middleware.
- API response shape: `{ success: boolean, data?: T, error?: { code: string, message: string } }`.
- Use async/await, and send errors through a central error handler.
- React: function components, server components where possible,
  and `"use client"` only where it is needed.
- Tailwind only, with no extra CSS frameworks. Mobile-first for check-in pages.
- Naming: camelCase for variables, PascalCase for components and types,
  kebab-case for file names in `frontend/src/components`.

## Git: local only
- **Never run** `git commit`, `git push`, `git merge`, `git rebase`, `git reset`,
  `git checkout <branch>` or open PRs. The developer reviews and runs everything locally first.
- Only edit files in the working tree. Read-only git commands (`git status`, `git diff`) are fine.
- Do not create or switch branches.
