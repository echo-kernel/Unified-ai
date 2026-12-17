-- Run this once in Supabase Dashboard → SQL Editor.
create table if not exists public.conversations (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New conversation',
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists conversations_user_updated_idx
  on public.conversations (user_id, updated_at desc);

alter table public.conversations enable row level security;

create policy "Users can read their own conversations"
  on public.conversations for select
  using (auth.uid() = user_id);

create policy "Users can create their own conversations"
  on public.conversations for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own conversations"
  on public.conversations for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own conversations"
  on public.conversations for delete
  using (auth.uid() = user_id);

 
create table if not exists public.workspace_data (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null check (key in ('gems', 'canvas')),
  value jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.workspace_data enable row level security;
create policy "Users can read their own workspace data"
  on public.workspace_data for select using (auth.uid() = user_id);
create policy "Users can create their own workspace data"
  on public.workspace_data for insert with check (auth.uid() = user_id);
create policy "Users can update their own workspace data"
  on public.workspace_data for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete their own workspace data"
  on public.workspace_data for delete using (auth.uid() = user_id);
