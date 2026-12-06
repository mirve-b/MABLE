-- Portal v2: project vs ongoing clients, marking projects complete, requests, a message thread per client,
-- access requests from unknown emails, and follow-up tracking.

-- ---------- projects: one-off or ongoing, active or complete ----------
alter table public.profiles
  add column plan text not null default 'project' check (plan in ('project', 'ongoing')),
  add column status text not null default 'active' check (status in ('active', 'complete')),
  add column completed_at timestamptz;

-- Can this client still see their loop? Active, ongoing, or completed less than 30 days ago.
create function public.client_open(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from profiles
    where id = uid
      and (status = 'active' or plan = 'ongoing' or completed_at > now() - interval '30 days')
  );
$$;

-- Can this client still act (reply, mark done)? Only while the project is active.
create function public.client_active(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from profiles where id = uid and status = 'active');
$$;

-- tighten reads: a wrapped project's client keeps read-only access for 30 days, then nothing
drop policy "updates: read own or admin" on public.updates;
create policy "updates: read own or admin" on public.updates
  for select using ((client_id = auth.uid() and public.client_open(auth.uid())) or public.is_admin());

drop policy "deliverables: read own or admin" on public.deliverables;
create policy "deliverables: read own or admin" on public.deliverables
  for select using ((client_id = auth.uid() and public.client_open(auth.uid())) or public.is_admin());

-- ---------- requests (an update of kind 'Request') ----------
alter table public.updates
  add column done_at timestamptz,
  add column nudged_at timestamptz,
  add column nudges int not null default 0;

update public.updates set stage = 'Request' where stage = 'Message';

-- The studio marks a request done (clients can't).
create function public.resolve_request(request_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update updates set done_at = now()
  where id = request_id
    and stage = 'Request'
    and done_at is null
    and is_admin();
$$;

revoke execute on function public.resolve_request (uuid) from public, anon;
grant execute on function public.resolve_request (uuid) to authenticated;

-- ---------- messages: one conversation per client ----------
-- Either side can write. A message can point at a request (update_id) when it answers one.
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  update_id uuid references public.updates (id) on delete set null,
  author_id uuid references public.profiles (id) on delete set null,
  from_studio boolean not null default false,
  body text not null check (length(body) between 1 and 4000),
  link text,
  created_at timestamptz not null default now(),
  -- when the other side saw it
  seen_at timestamptz
);

create index messages_client on public.messages (client_id, created_at);

alter table public.messages enable row level security;

create policy "messages: read own or admin" on public.messages
  for select using ((client_id = auth.uid() and public.client_open(auth.uid())) or public.is_admin());

-- Studio messages must come from an admin; client messages only in their own conversation, while active.
create policy "messages: write" on public.messages
  for insert with check (
    author_id = auth.uid()
    and (
      (from_studio and public.is_admin())
      or (
        not from_studio
        and client_id = auth.uid()
        and public.client_active(auth.uid())
        and (update_id is null or exists (select 1 from public.updates u where u.id = update_id and u.client_id = auth.uid()))
      )
    )
  );

create policy "messages: admin edits" on public.messages
  for update using (public.is_admin());
create policy "messages: admin deletes" on public.messages
  for delete using (public.is_admin());

-- The client marks studio messages in their conversation as seen.
create function public.mark_messages_seen()
returns void
language sql
security definer
set search_path = public
as $$
  update messages set seen_at = now()
  where client_id = auth.uid() and from_studio and seen_at is null;
$$;

revoke execute on function public.mark_messages_seen () from public, anon;
grant execute on function public.mark_messages_seen () to authenticated;

-- ---------- access requests: unknown emails typed at /loop ----------
create table public.access_requests (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  created_at timestamptz not null default now(),
  handled_at timestamptz
);

create unique index access_requests_open on public.access_requests (lower(email)) where handled_at is null;

alter table public.access_requests enable row level security;

-- Only admins read or change them; they're created by the request-access function.
create policy "access: admin reads" on public.access_requests
  for select using (public.is_admin());
create policy "access: admin edits" on public.access_requests
  for update using (public.is_admin());
create policy "access: admin deletes" on public.access_requests
  for delete using (public.is_admin());

-- ---------- live ----------
alter table public.messages replica identity full;
alter table public.access_requests replica identity full;
alter table public.profiles replica identity full;
alter publication supabase_realtime add table public.messages, public.access_requests, public.profiles;
