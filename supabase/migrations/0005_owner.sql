-- The owner (Mirvé) is the only one who can open Settings: invoice details, proposal and contract
-- templates, and the team. Other admins run clients and the inbox.

alter table public.profiles add column is_owner boolean not null default false;

create function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and is_owner);
$$;

-- Nobody but the owner can change anyone's role or owner flag from the app.
-- (The invite function runs as the service role, so auth.uid() is empty there and it's allowed.)
create function public.guard_profile_roles()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null
     and not public.is_owner()
     and (new.role is distinct from old.role or new.is_owner is distinct from old.is_owner) then
    raise exception 'Only the owner can change roles.';
  end if;
  return new;
end;
$$;

create trigger profiles_guard_roles
  before update on public.profiles
  for each row execute function public.guard_profile_roles();

-- Settings: everyone signed in can read (clients need the billing block on invoices); only the owner writes.
drop policy "settings: admin writes" on public.settings;
create policy "settings: owner writes" on public.settings
  for all using (public.is_owner()) with check (public.is_owner());
