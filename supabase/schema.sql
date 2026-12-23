-- Family Christian Fellowship — Church Management System
-- Run this script in your Supabase project's SQL Editor.

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- 1. Church Settings (single row)
create table if not exists public.church_settings (
  id uuid primary key default gen_random_uuid(),
  church_name text not null default 'Family Christian Fellowship',
  tagline text not null default 'Whatever your need is, God can meet that need.',
  senior_pastor text not null default '',
  address text not null default 'Brgy. Payao, Catbalogan City',
  logo_url text not null default '/images/church-logo.jpg',
  updated_at timestamptz not null default now()
);

-- Seed default settings if empty
insert into public.church_settings (church_name, tagline, senior_pastor, address)
select 'Family Christian Fellowship', 'Whatever your need is, God can meet that need.', '', 'Brgy. Payao, Catbalogan City'
where not exists (select 1 from public.church_settings);

-- 2. Members
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  birthday date,
  gender text check (gender in ('Male', 'Female', 'Prefer not to say') or gender is null),
  address text,
  status text not null default 'active' check (status in ('active', 'visitor', 'inactive')),
  avatar_url text,
  created_at timestamptz not null default now()
);

-- 3. Groups / Ministries
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  leader_id uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 4. Group Members (many-to-many with 2-level hierarchy: Leader -> Member -> Sub-member)
create table if not exists public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  parent_member_id uuid references public.members(id) on delete set null,
  joined_at timestamptz not null default now(),
  primary key (group_id, member_id)
);

-- 5. Services / Events (for Attendance)
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  service_date date not null default current_date,
  service_type text not null default 'sunday' check (service_type in ('sunday', 'midweek', 'special')),
  created_at timestamptz not null default now()
);

-- 6. Attendance
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  status text not null default 'present' check (status in ('present', 'absent', 'excused')),
  recorded_at timestamptz not null default now(),
  unique (service_id, member_id)
);

-- 7. Giving Purposes
create table if not exists public.giving_purposes (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.giving_purposes (name)
values ('Offering'), ('Love Gift'), ('Missions'), ('Fund')
on conflict (name) do nothing;

-- 8. Giving Records (PHP / Pesos)
create table if not exists public.giving_records (
  id uuid primary key default gen_random_uuid(),
  giving_date date not null default current_date,
  member_id uuid references public.members(id) on delete set null,
  donor_name text not null,
  purpose_id uuid references public.giving_purposes(id) on delete set null,
  amount numeric(12, 2) not null check (amount > 0),
  payment_method text not null check (payment_method in ('cash', 'gcash', 'bank_transfer')),
  reference_number text,
  proof_image_path text,
  status text not null default 'verified' check (status in ('pending', 'verified', 'rejected')),
  notes text,
  recorded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Safe Public View for Homepage (hides birthday and address!)
create or replace view public.public_members as
select id, full_name, avatar_url, status
from public.members;

grant select on public.public_members to anon, authenticated;

-- Enable Row Level Security (RLS)
alter table public.church_settings enable row level security;
alter table public.members enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.services enable row level security;
alter table public.attendance enable row level security;
alter table public.giving_purposes enable row level security;
alter table public.giving_records enable row level security;

-- Public read-only policies (safe tables only)
drop policy if exists "Public can read church settings" on public.church_settings;
create policy "Public can read church settings"
  on public.church_settings for select to anon, authenticated using (true);

drop policy if exists "Public can read groups" on public.groups;
create policy "Public can read groups"
  on public.groups for select to anon, authenticated using (true);

drop policy if exists "Public can read group members" on public.group_members;
create policy "Public can read group members"
  on public.group_members for select to anon, authenticated using (true);

-- Authenticated (Admin) full access policies
drop policy if exists "Admin manages church settings" on public.church_settings;
create policy "Admin manages church settings"
  on public.church_settings for all to authenticated using (true) with check (true);

drop policy if exists "Admin manages members" on public.members;
create policy "Admin manages members"
  on public.members for all to authenticated using (true) with check (true);

drop policy if exists "Admin manages groups" on public.groups;
create policy "Admin manages groups"
  on public.groups for all to authenticated using (true) with check (true);

drop policy if exists "Admin manages group members" on public.group_members;
create policy "Admin manages group members"
  on public.group_members for all to authenticated using (true) with check (true);

drop policy if exists "Admin manages services" on public.services;
create policy "Admin manages services"
  on public.services for all to authenticated using (true) with check (true);

drop policy if exists "Admin manages attendance" on public.attendance;
create policy "Admin manages attendance"
  on public.attendance for all to authenticated using (true) with check (true);

drop policy if exists "Admin manages giving purposes" on public.giving_purposes;
create policy "Admin manages giving purposes"
  on public.giving_purposes for all to authenticated using (true) with check (true);

drop policy if exists "Admin manages giving records" on public.giving_records;
create policy "Admin manages giving records"
  on public.giving_records for all to authenticated using (true) with check (true);

-- Private Storage Bucket for GCash / Bank Transfer proof screenshots
insert into storage.buckets (id, name, public)
values ('giving-proofs', 'giving-proofs', false)
on conflict (id) do nothing;

drop policy if exists "Admin uploads giving proofs" on storage.objects;
create policy "Admin uploads giving proofs"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'giving-proofs');

drop policy if exists "Admin reads giving proofs" on storage.objects;
create policy "Admin reads giving proofs"
  on storage.objects for select to authenticated
  using (bucket_id = 'giving-proofs');

drop policy if exists "Admin deletes giving proofs" on storage.objects;
create policy "Admin deletes giving proofs"
  on storage.objects for delete to authenticated
  using (bucket_id = 'giving-proofs');

-- 9. Admin Accounts (for changing login username without email confirmation lockout)
create table if not exists public.admin_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  email text not null,
  updated_at timestamptz not null default now()
);

alter table public.admin_accounts enable row level security;

drop policy if exists "Admin manages own account" on public.admin_accounts;
create policy "Admin manages own account"
  on public.admin_accounts for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace function public.resolve_admin_login_email(p_username text)
returns text
language sql
security definer
set search_path = public
as $$
  select email
  from public.admin_accounts
  where lower(username) = lower(trim(p_username))
  limit 1;
$$;

grant execute on function public.resolve_admin_login_email(text) to anon, authenticated;
