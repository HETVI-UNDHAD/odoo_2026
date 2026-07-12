# AssetFlow — Enterprise Asset & Resource Management System

Full-stack scaffold matching the AssetFlow spec: React (Vite) frontend + Node.js/Express backend + Supabase (Postgres + Auth) database.

## What's implemented

- **Database (Supabase/Postgres)**: full schema for departments, employees, asset categories, assets, allocations, bookings, maintenance requests, audit cycles/items, notifications, activity logs — with DB-level guarantees:
  - **No double-allocation**: a partial unique index allows only one `Active` allocation per asset.
  - **No overlapping bookings**: a GiST exclusion constraint rejects any two `Upcoming`/`Ongoing` bookings for the same asset whose time ranges intersect.
- **Backend (Express)**: REST API for every screen in the spec, with role checks (Admin / Asset Manager / Department Head / Employee) enforced server-side, plus the double-allocation and booking-overlap business logic (checked both at the app level for a friendly error, and backstopped by the DB constraints above).
- **Frontend (React + Tailwind, dark theme matching your wireframes)**: Login/Signup, Dashboard (KPIs), Organization Setup (3 tabs: Departments / Categories / Employees + role promotion), Asset Directory & Registration, Allocation & Transfer (with the conflict UI from Screen 5), Resource Booking (with overlap error UI from Screen 6), Maintenance kanban (Screen 7), Audit cycles & checklist (Screen 8), Reports (Screen 9), Notifications & Activity Log (Screen 10).

## 1. Set up Supabase

1. Create a project at https://supabase.com.
2. Go to **SQL Editor** → paste the contents of `supabase_schema.sql` → Run.
3. Go to **Project Settings → API** and copy:
   - `Project URL`
   - `anon public` key
   - `service_role` key (keep secret — backend only)
4. Go to **Authentication → Providers** and make sure Email is enabled. Since signup is done via the backend's admin API, you can leave "Confirm email" off or on — the backend creates users pre-confirmed.

## 2. Backend

```bash
cd backend
cp .env.example .env
# fill in SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env
npm install
npm run dev
```
Runs on `http://localhost:4000`.

### Create your first Admin
Signup always creates an `Employee`. To get your first Admin:
1. Sign up normally through the app (or `POST /api/auth/signup`).
2. In Supabase → Table Editor → `employees`, manually set that row's `role` to `Admin`.
3. From then on, use that Admin account to promote others via the Employee Directory screen (`PATCH /api/organization/employees/:id/role`) — no more manual DB edits needed.

## 3. Frontend

```bash
cd frontend
cp .env.example .env
# fill in VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_API_BASE_URL
npm install
npm run dev
```
Runs on `http://localhost:5173`.

## API overview

| Area | Base path |
|---|---|
| Auth | `/api/auth` (signup, login, forgot-password, me) |
| Org setup | `/api/organization` (departments, categories, employees + role promotion) |
| Assets | `/api/assets` (register, search/filter, detail w/ history) |
| Allocation & transfer | `/api/allocations` (allocate, conflict → transfer-request → transfer-approve, return) |
| Bookings | `/api/bookings` (book with overlap check, cancel, reschedule) |
| Maintenance | `/api/maintenance` (raise → approve/reject → assign-technician → start-progress → resolve) |
| Audits | `/api/audits` (create cycle w/ auto-populated items, verify items, discrepancy report, close) |
| Notifications | `/api/notifications` (list, mark read, activity-log) |
| Dashboard/Reports | `/api/dashboard` (summary KPIs, recent-activity, reports/*) |

Every route (except signup/login) requires `Authorization: Bearer <supabase_access_token>`, which the frontend attaches automatically from the Supabase session.

## Notes / next steps to productionize

- File uploads (asset photos, maintenance photos, documents) currently accept a `photo_url`/`documents` string — wire up Supabase Storage and upload from the frontend before setting these fields.
- The frontend currently renders one flat list per lifecycle stage for Maintenance (kanban) and a simple table for Bookings; a calendar/drag-and-drop UI can be swapped in without changing the API.
- Add rate limiting / input validation (e.g. zod) on the Express routes before deploying publicly.
- RLS policies in the schema currently allow authenticated read access directly via Supabase; tighten or remove these if you want *all* access funneled through the backend.
