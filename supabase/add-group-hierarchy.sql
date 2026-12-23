-- Group Hierarchy Migration: Leader -> Member -> Sub-member
-- Run this ONCE in your Supabase SQL Editor.

alter table public.group_members
  add column if not exists parent_member_id uuid references public.members(id) on delete set null;

create index if not exists idx_group_members_parent
  on public.group_members(group_id, parent_member_id);
