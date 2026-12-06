-- Questionnaires (sent to a client, answered once on /loop, then only the studio sees the answers),
-- invoices, and the studio's billing details.

-- ---------- services on each client (what's in their contract) ----------
alter table public.profiles add column services text[] not null default '{}';

-- ---------- questionnaires ----------
create table public.questionnaires (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  title text not null default 'Project questionnaire',
  -- [{ id, text, type: 'short' | 'long' | 'choice', options?: string[] }]
  questions jsonb not null,
  -- { [questionId]: string | string[] }
  answers jsonb,
  created_at timestamptz not null default now(),
  submitted_at timestamptz
);

create index questionnaires_client on public.questionnaires (client_id, created_at desc);

alter table public.questionnaires enable row level security;

-- The client only sees a questionnaire until they send it back.
create policy "questionnaires: client sees open ones, admin all" on public.questionnaires
  for select using (
    public.is_admin()
    or (client_id = auth.uid() and submitted_at is null and public.client_active(auth.uid()))
  );
create policy "questionnaires: admin inserts" on public.questionnaires
  for insert with check (public.is_admin());
create policy "questionnaires: admin edits" on public.questionnaires
  for update using (public.is_admin());
create policy "questionnaires: admin deletes" on public.questionnaires
  for delete using (public.is_admin());

-- The client sends their answers, once.
create function public.submit_questionnaire(questionnaire_id uuid, given jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update questionnaires set answers = given, submitted_at = now()
  where id = questionnaire_id
    and client_id = auth.uid()
    and submitted_at is null
    and client_active(auth.uid());
  if not found then
    raise exception 'This questionnaire is already sent or closed.';
  end if;
end;
$$;

revoke execute on function public.submit_questionnaire (uuid, jsonb) from public, anon;
grant execute on function public.submit_questionnaire (uuid, jsonb) to authenticated;

-- ---------- invoices ----------
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  number text not null unique,
  issued_on date not null default current_date,
  due_on date,
  currency text not null default 'USD',
  -- [{ description, qty, price }]
  items jsonb not null default '[]',
  -- percent, e.g. 10 for 10%
  tax_rate numeric not null default 0 check (tax_rate >= 0 and tax_rate <= 100),
  -- the client's billing name / address lines, as printed
  bill_to text not null default '',
  notes text not null default '',
  status text not null default 'unpaid' check (status in ('unpaid', 'paid', 'void')),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index invoices_client on public.invoices (client_id, issued_on desc);

alter table public.invoices enable row level security;

create policy "invoices: read own or admin" on public.invoices
  for select using ((client_id = auth.uid() and public.client_open(auth.uid()) and status <> 'void') or public.is_admin());
create policy "invoices: admin inserts" on public.invoices
  for insert with check (public.is_admin());
create policy "invoices: admin edits" on public.invoices
  for update using (public.is_admin());
create policy "invoices: admin deletes" on public.invoices
  for delete using (public.is_admin());

-- ---------- studio settings (billing details printed on invoices) ----------
create table public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.settings enable row level security;

-- signed-in clients need the billing block to print their invoice; only admins change it
create policy "settings: signed-in read" on public.settings
  for select using (auth.uid() is not null);
create policy "settings: admin writes" on public.settings
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------- live ----------
alter table public.questionnaires replica identity full;
alter table public.invoices replica identity full;
alter publication supabase_realtime add table public.questionnaires, public.invoices, public.settings;
