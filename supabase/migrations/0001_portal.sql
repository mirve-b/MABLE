-- MABLE client portal: /loop for clients, /admin for the studio.
-- Run once in Supabase → SQL editor (or `supabase db push`).

-- Everyone who can sign in. Rows are made automatically when a user is invited.
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null,
  name text not null default '',
  company text not null default '',
  role text not null default 'client' check (role in ('client', 'admin')),
  created_at timestamptz not null default now()
);

-- Updates the studio pushes to one client.
create table public.updates (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  stage text not null default 'Update',
  title text not null check (length(title) between 1 and 200),
  body text not null default '',
  link text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  emailed_at timestamptz,
  read_at timestamptz
);

create index updates_client_created on public.updates (client_id, created_at desc);

-- Is the signed-in user an admin? (security definer so policies can call it without recursion)
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

alter table public.profiles enable row level security;
alter table public.updates enable row level security;

-- Clients see only themselves; admins see everyone. Only admins edit profiles (so nobody can make themselves admin).
create policy "profiles: read own or admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "profiles: admin edits" on public.profiles
  for update using (public.is_admin());
create policy "profiles: admin deletes" on public.profiles
  for delete using (public.is_admin());

-- Clients read only their own updates; admins do everything.
create policy "updates: read own or admin" on public.updates
  for select using (client_id = auth.uid() or public.is_admin());
create policy "updates: admin inserts" on public.updates
  for insert with check (public.is_admin());
create policy "updates: admin edits" on public.updates
  for update using (public.is_admin());
create policy "updates: admin deletes" on public.updates
  for delete using (public.is_admin());

-- Clients can't edit updates, but they can mark their own as read.
create function public.mark_read(ids uuid[])
returns void
language sql
security definer
set search_path = public
as $$
  update updates set read_at = now()
  where id = any (ids) and client_id = auth.uid() and read_at is null;
$$;

revoke execute on function public.mark_read (uuid[]) from public, anon;
grant execute on function public.mark_read (uuid[]) to authenticated;

-- A profile row for every new auth user (invites carry name/company in their metadata).
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into profiles (id, email, name, company)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.raw_user_meta_data ->> 'company', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
