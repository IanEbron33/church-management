-- Optional Migration: Custom Admin Username support
-- Run this ONCE in your Supabase SQL Editor if you want to change the admin login username from Settings.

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

-- Lookup email by username at login time (case-insensitive)
-- Uses SECURITY DEFINER so anonymous visitors cannot browse admin_accounts.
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
