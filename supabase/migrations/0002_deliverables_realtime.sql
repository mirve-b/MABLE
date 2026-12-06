-- Deliverables (the work list a client sees: done / in progress / up next) and live updates.

create table public.deliverables (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (length(title) between 1 and 200),
  status text not null default 'next' check (status in ('done', 'doing', 'next')),
  position int not null default 0,
  created_at timestamptz not null default now(),
  done_at timestamptz
);

create index deliverables_client on public.deliverables (client_id, position);

alter table public.deliverables enable row level security;

create policy "deliverables: read own or admin" on public.deliverables
  for select using (client_id = auth.uid() or public.is_admin());
create policy "deliverables: admin inserts" on public.deliverables
  for insert with check (public.is_admin());
create policy "deliverables: admin edits" on public.deliverables
  for update using (public.is_admin());
create policy "deliverables: admin deletes" on public.deliverables
  for delete using (public.is_admin());

-- Push row changes to open pages, so /loop updates the moment /admin saves.
-- (Row-level security still applies: a client only receives their own rows.)
alter table public.updates replica identity full;
alter table public.deliverables replica identity full;
alter publication supabase_realtime add table public.updates, public.deliverables;
