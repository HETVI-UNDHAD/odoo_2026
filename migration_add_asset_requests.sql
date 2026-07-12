-- Migration: Add asset_requests table for employee/dept-head resource requests
-- Run in Supabase SQL Editor

create type asset_request_status as enum ('Pending', 'Approved', 'Rejected');

create table asset_requests (
  id uuid primary key default gen_random_uuid(),
  requested_by uuid not null references employees(id) on delete cascade,
  department_id uuid references departments(id) on delete set null,
  asset_id uuid references assets(id) on delete set null,  -- specific asset requested (optional)
  asset_category_id uuid references asset_categories(id) on delete set null,
  reason text not null,
  status asset_request_status not null default 'Pending',
  reviewed_by uuid references employees(id) on delete set null,
  review_notes text,
  allocation_id uuid references allocations(id) on delete set null, -- set on approval
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index idx_asset_requests_status on asset_requests(status);
create index idx_asset_requests_requested_by on asset_requests(requested_by);

alter table asset_requests enable row level security;
create policy "read asset_requests" on asset_requests for select using (auth.role() = 'authenticated');
