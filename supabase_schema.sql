-- =========================================================
-- AssetFlow - Supabase Schema
-- Run this in Supabase SQL Editor (Project > SQL Editor > New query)
-- =========================================================

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- ---------------------------------------------------------
-- ENUM TYPES
-- ---------------------------------------------------------
create type user_role as enum ('Admin', 'Asset Manager', 'Department Head', 'Employee');
create type dept_status as enum ('Active', 'Inactive');
create type asset_status as enum ('Available', 'Allocated', 'Reserved', 'Under Maintenance', 'Lost', 'Retired', 'Disposed');
create type allocation_status as enum ('Active', 'Returned', 'Transfer Requested', 'Transfer Approved', 'Return Requested');
create type booking_status as enum ('Upcoming', 'Ongoing', 'Completed', 'Cancelled');
create type maintenance_status as enum ('Pending', 'Approved', 'Rejected', 'Technician Assigned', 'In Progress', 'Resolved');
create type audit_item_status as enum ('Pending', 'Verified', 'Missing', 'Damaged');
create type audit_cycle_status as enum ('Open', 'Closed');

-- ---------------------------------------------------------
-- DEPARTMENTS
-- ---------------------------------------------------------
create table departments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  head_employee_id uuid, -- FK added after employees table exists
  parent_department_id uuid references departments(id) on delete set null,
  status dept_status not null default 'Active',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------
-- EMPLOYEES (linked 1:1 with Supabase auth.users)
-- ---------------------------------------------------------
create table employees (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete cascade,
  name text not null,
  email text not null unique,
  department_id uuid references departments(id) on delete set null,
  role user_role not null default 'Employee',
  status dept_status not null default 'Active',
  created_at timestamptz not null default now()
);

alter table departments
  add constraint departments_head_fk foreign key (head_employee_id) references employees(id) on delete set null;

-- ---------------------------------------------------------
-- ASSET CATEGORIES
-- ---------------------------------------------------------
create table asset_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  extra_fields jsonb default '{}'::jsonb, -- e.g. {"warranty_period_months": 24}
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------
-- ASSETS
-- ---------------------------------------------------------
create table assets (
  id uuid primary key default gen_random_uuid(),
  asset_tag text not null unique, -- auto-generated e.g. AF-0001
  name text not null,
  category_id uuid references asset_categories(id) on delete set null,
  serial_number text,
  acquisition_date date,
  acquisition_cost numeric(12,2),
  condition text default 'Good',
  location text,
  status asset_status not null default 'Available',
  is_bookable boolean not null default false,
  department_id uuid references departments(id) on delete set null,
  photo_url text,
  documents jsonb default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- sequence to drive AF-0001 style tags
create sequence if not exists asset_tag_seq start 1;

create or replace function next_asset_tag() returns text as $$
declare n int;
begin
  n := nextval('asset_tag_seq');
  return 'AF-' || lpad(n::text, 4, '0');
end;
$$ language plpgsql;

-- ---------------------------------------------------------
-- ALLOCATIONS (+ transfer workflow embedded via status)
-- ---------------------------------------------------------
create table allocations (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references assets(id) on delete cascade,
  employee_id uuid references employees(id) on delete set null,
  department_id uuid references departments(id) on delete set null,
  allocated_date timestamptz not null default now(),
  expected_return_date date,
  actual_return_date timestamptz,
  return_condition_notes text,
  status allocation_status not null default 'Active',
  -- transfer workflow fields
  transfer_requested_to uuid references employees(id) on delete set null,
  transfer_reason text,
  transfer_requested_at timestamptz,
  transfer_approved_at timestamptz,
  created_at timestamptz not null default now()
);

-- Partial unique index: an asset can only have ONE active allocation at a time.
-- This is the DB-level backstop for the "no double allocation" business rule.
create unique index one_active_allocation_per_asset
  on allocations (asset_id)
  where status = 'Active';

-- ---------------------------------------------------------
-- BOOKINGS (shared resource time-slot booking, overlap-checked)
-- ---------------------------------------------------------
create table bookings (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references assets(id) on delete cascade,
  booked_by uuid not null references employees(id) on delete cascade,
  department_id uuid references departments(id) on delete set null,
  start_time timestamptz not null,
  end_time timestamptz not null,
  purpose text,
  status booking_status not null default 'Upcoming',
  created_at timestamptz not null default now(),
  constraint booking_time_valid check (end_time > start_time)
);

-- Use an exclusion constraint (requires btree_gist) to guarantee no overlapping
-- ACTIVE bookings for the same asset at the DB level.
create extension if not exists btree_gist;

alter table bookings
  add constraint no_overlapping_bookings
  exclude using gist (
    asset_id with =,
    tstzrange(start_time, end_time) with &&
  )
  where (status in ('Upcoming', 'Ongoing'));

-- ---------------------------------------------------------
-- MAINTENANCE REQUESTS
-- ---------------------------------------------------------
create table maintenance_requests (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references assets(id) on delete cascade,
  raised_by uuid not null references employees(id) on delete cascade,
  issue_description text not null,
  priority text not null default 'Medium', -- Low / Medium / High / Critical
  photo_url text,
  status maintenance_status not null default 'Pending',
  approved_by uuid references employees(id),
  technician_name text,
  resolution_notes text,
  raised_at timestamptz not null default now(),
  approved_at timestamptz,
  resolved_at timestamptz
);

-- ---------------------------------------------------------
-- AUDIT CYCLES + AUDIT ITEMS
-- ---------------------------------------------------------
create table audit_cycles (
  id uuid primary key default gen_random_uuid(),
  scope_department_id uuid references departments(id) on delete set null,
  scope_location text,
  start_date date not null,
  end_date date not null,
  status audit_cycle_status not null default 'Open',
  created_by uuid references employees(id),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

create table audit_cycle_auditors (
  audit_cycle_id uuid references audit_cycles(id) on delete cascade,
  employee_id uuid references employees(id) on delete cascade,
  primary key (audit_cycle_id, employee_id)
);

create table audit_items (
  id uuid primary key default gen_random_uuid(),
  audit_cycle_id uuid not null references audit_cycles(id) on delete cascade,
  asset_id uuid not null references assets(id) on delete cascade,
  expected_location text,
  verification_status audit_item_status not null default 'Pending',
  notes text,
  verified_by uuid references employees(id),
  verified_at timestamptz
);

-- ---------------------------------------------------------
-- NOTIFICATIONS + ACTIVITY LOG
-- ---------------------------------------------------------
create table notifications (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid references employees(id) on delete cascade,
  type text not null, -- e.g. 'Asset Assigned', 'Booking Confirmed', 'Overdue Return Alert'
  message text not null,
  is_read boolean not null default false,
  related_entity_type text, -- 'asset' | 'booking' | 'maintenance' | 'allocation' | 'audit'
  related_entity_id uuid,
  created_at timestamptz not null default now()
);

create table activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_employee_id uuid references employees(id) on delete set null,
  action text not null, -- e.g. 'Approved maintenance request AF-0063'
  entity_type text,
  entity_id uuid,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------
-- USEFUL INDEXES
-- ---------------------------------------------------------
create index idx_assets_status on assets(status);
create index idx_assets_department on assets(department_id);
create index idx_allocations_asset on allocations(asset_id);
create index idx_bookings_asset on bookings(asset_id, start_time);
create index idx_maintenance_status on maintenance_requests(status);
create index idx_notifications_employee on notifications(employee_id, is_read);

-- ---------------------------------------------------------
-- ROW LEVEL SECURITY
-- The backend (Node/Express) uses the Supabase SERVICE ROLE key and
-- enforces role logic in application code, so RLS is enabled with a
-- permissive "service role only" policy set. If you later call Supabase
-- directly from the frontend with the anon key, tighten these policies.
-- ---------------------------------------------------------
alter table departments enable row level security;
alter table employees enable row level security;
alter table asset_categories enable row level security;
alter table assets enable row level security;
alter table allocations enable row level security;
alter table bookings enable row level security;
alter table maintenance_requests enable row level security;
alter table audit_cycles enable row level security;
alter table audit_cycle_auditors enable row level security;
alter table audit_items enable row level security;
alter table notifications enable row level security;
alter table activity_logs enable row level security;

-- service_role bypasses RLS by default in Supabase, so no explicit policy
-- is required for the backend. These policies allow authenticated users
-- read-only access directly (optional, safe default for a dashboard-lite use).
create policy "read own employee row" on employees for select using (auth.uid() = auth_user_id);
create policy "read departments" on departments for select using (auth.role() = 'authenticated');
create policy "read categories" on asset_categories for select using (auth.role() = 'authenticated');
create policy "read assets" on assets for select using (auth.role() = 'authenticated');
create policy "read allocations" on allocations for select using (auth.role() = 'authenticated');
create policy "read bookings" on bookings for select using (auth.role() = 'authenticated');
create policy "read maintenance" on maintenance_requests for select using (auth.role() = 'authenticated');
create policy "read notifications" on notifications for select using (auth.uid() = (select auth_user_id from employees where id = employee_id));

-- ---------------------------------------------------------
-- TRIGGER: keep assets.updated_at fresh
-- ---------------------------------------------------------
create or replace function set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger trg_assets_updated_at
  before update on assets
  for each row execute function set_updated_at();
