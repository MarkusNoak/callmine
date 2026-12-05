-- Flera kundbolag (organisationer) i samma databas.
--
-- Varje rad i kundtabellerna hör till en organisation via org_id. Inloggade
-- användare ser bara rader i organisationer där de är medlemmar (RLS).
-- Servern med service role går fortfarande förbi RLS och måste själv filtrera
-- på org_id, vilket appen gör överallt.
--
-- Tabellerna är tomma när migrationen körs, så org_id kan bli NOT NULL direkt.
-- Migrationen går att köra flera gånger.

-- ---------------------------------------------------------------------------
-- Organisationer, medlemskap och inbjudningar
-- ---------------------------------------------------------------------------

create table if not exists public.orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  plan text,
  stripe_customer_id text unique,
  created_at timestamptz not null default now()
);

create table if not exists public.memberships (
  org_id uuid not null references public.orgs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  -- Kopia av användarens mejl, så att teamlistan kan visas utan att läsa auth.users.
  email text,
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index if not exists memberships_user_idx on public.memberships (user_id);

create table if not exists public.invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs (id) on delete cascade,
  email text not null check (position('@' in email) > 1),
  role text not null default 'member' check (role in ('admin', 'member')),
  token text not null unique
    default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id) on delete set null
);
create index if not exists invites_org_idx on public.invites (org_id);
-- En väntande inbjudan per mejladress och organisation.
create unique index if not exists invites_pending_email_idx
  on public.invites (org_id, lower(email)) where accepted_at is null;

-- Hemligheter per organisation. Egen tabell så att bara administratörer kan läsa dem.
-- telephony_key skyddar organisationens telefoniwebhook (se src/lib/telephony/org.ts).
create table if not exists public.org_secrets (
  org_id uuid primary key references public.orgs (id) on delete cascade,
  telephony_key text not null unique
    default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);

alter table public.orgs enable row level security;
alter table public.memberships enable row level security;
alter table public.invites enable row level security;
alter table public.org_secrets enable row level security;

-- ---------------------------------------------------------------------------
-- Hjälpfunktioner för policyerna. security definer så att de kan läsa
-- memberships utan att policyerna på memberships anropar sig själva.
-- ---------------------------------------------------------------------------

create or replace function public.is_member(org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.org_id = org and m.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_admin(org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.org_id = org and m.user_id = (select auth.uid()) and m.role = 'admin'
  );
$$;

-- Lagringsvägar börjar med "<org_id>/". Text jämförs, så att andra namn bara ger false.
create or replace function public.is_member_path(path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.user_id = (select auth.uid())
      and m.org_id::text = split_part(path, '/', 1)
  );
$$;

revoke execute on function public.is_member(uuid) from public, anon;
revoke execute on function public.is_admin(uuid) from public, anon;
revoke execute on function public.is_member_path(text) from public, anon;
grant execute on function public.is_member(uuid) to authenticated, service_role;
grant execute on function public.is_admin(uuid) to authenticated, service_role;
grant execute on function public.is_member_path(text) to authenticated, service_role;

-- Skapar en organisation med den inloggade användaren som administratör.
create or replace function public.create_org(org_name text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  new_id uuid;
begin
  if uid is null then
    raise exception 'Inte inloggad' using errcode = '28000';
  end if;
  if char_length(btrim(coalesce(org_name, ''))) not between 1 and 120 then
    raise exception 'Ogiltigt namn' using errcode = '22023';
  end if;
  insert into public.orgs (name) values (btrim(org_name)) returning id into new_id;
  insert into public.memberships (org_id, user_id, role, email)
    values (new_id, uid, 'admin', lower((select auth.jwt()) ->> 'email'));
  insert into public.org_secrets (org_id) values (new_id);
  return new_id;
end;
$$;

-- Tar emot en inbjudan. Mejladressen måste vara den inbjudna, så att en
-- vidarebefordrad länk inte släpper in någon annan.
create or replace function public.accept_invite(invite_token text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  user_email text := lower((select auth.jwt()) ->> 'email');
  inv public.invites;
begin
  if uid is null then
    raise exception 'Inte inloggad' using errcode = '28000';
  end if;
  select * into inv from public.invites where token = invite_token for update;
  if not found then
    raise exception 'Inbjudan finns inte' using errcode = 'P0002';
  end if;
  if inv.accepted_at is not null then
    -- Samma person som redan gått med kan öppna länken igen.
    if inv.accepted_by = uid then return inv.org_id; end if;
    raise exception 'Inbjudan är redan använd' using errcode = '22023';
  end if;
  if inv.expires_at < now() then
    raise exception 'Inbjudan har gått ut' using errcode = '22023';
  end if;
  if lower(inv.email) <> user_email then
    raise exception 'Inbjudan gäller en annan mejladress' using errcode = '42501';
  end if;
  insert into public.memberships (org_id, user_id, role, email)
    values (inv.org_id, uid, inv.role, user_email)
    on conflict (org_id, user_id) do nothing;
  update public.invites set accepted_at = now(), accepted_by = uid where id = inv.id;
  return inv.org_id;
end;
$$;

revoke execute on function public.create_org(text) from public, anon;
revoke execute on function public.accept_invite(text) from public, anon;
grant execute on function public.create_org(text) to authenticated;
grant execute on function public.accept_invite(text) to authenticated;

-- Policyer för organisationerna själva.
drop policy if exists orgs_select on public.orgs;
create policy orgs_select on public.orgs for select to authenticated
  using (public.is_member(id));
drop policy if exists orgs_update on public.orgs;
create policy orgs_update on public.orgs for update to authenticated
  using (public.is_admin(id)) with check (public.is_admin(id));

drop policy if exists memberships_select on public.memberships;
create policy memberships_select on public.memberships for select to authenticated
  using (public.is_member(org_id));
-- Administratörer tar bort medlemmar, och var och en kan lämna själv.
drop policy if exists memberships_delete on public.memberships;
create policy memberships_delete on public.memberships for delete to authenticated
  using (public.is_admin(org_id) or user_id = (select auth.uid()));
drop policy if exists memberships_update on public.memberships;
create policy memberships_update on public.memberships for update to authenticated
  using (public.is_admin(org_id)) with check (public.is_admin(org_id));
-- Nya medlemskap skapas bara via create_org och accept_invite.

drop policy if exists invites_admin on public.invites;
create policy invites_admin on public.invites for all to authenticated
  using (public.is_admin(org_id)) with check (public.is_admin(org_id));

drop policy if exists org_secrets_admin on public.org_secrets;
create policy org_secrets_admin on public.org_secrets for select to authenticated
  using (public.is_admin(org_id));

-- ---------------------------------------------------------------------------
-- org_id på alla kundtabeller
-- ---------------------------------------------------------------------------

alter table public.calls add column if not exists org_id uuid not null references public.orgs (id) on delete cascade;
alter table public.agent_settings add column if not exists org_id uuid not null references public.orgs (id) on delete cascade;
alter table public.agent_runs add column if not exists org_id uuid not null references public.orgs (id) on delete cascade;
alter table public.automations add column if not exists org_id uuid not null references public.orgs (id) on delete cascade;
alter table public.automation_runs add column if not exists org_id uuid not null references public.orgs (id) on delete cascade;
alter table public.prospects add column if not exists org_id uuid not null references public.orgs (id) on delete cascade;
alter table public.business_profile add column if not exists org_id uuid not null references public.orgs (id) on delete cascade;
-- En prenumeration kan komma från Stripe innan den kopplats till en organisation
-- (t.ex. köpt utan inloggning), så här får org_id vara tomt.
alter table public.subscriptions add column if not exists org_id uuid references public.orgs (id) on delete set null;

-- Primärnycklar som var globala blir per organisation.
alter table public.agent_settings drop constraint if exists agent_settings_pkey;
alter table public.agent_settings add constraint agent_settings_pkey primary key (org_id, agent);

alter table public.automations drop constraint if exists automations_pkey;
alter table public.automations add constraint automations_pkey primary key (org_id, id);

-- Prospektens id kommer från samtalen eller tiden, så de är unika bara inom en organisation.
alter table public.prospects drop constraint if exists prospects_pkey;
alter table public.prospects add constraint prospects_pkey primary key (org_id, id);

-- Verksamhetsprofilen: en rad per organisation i stället för raden 'default'.
alter table public.business_profile drop constraint if exists business_profile_pkey;
alter table public.business_profile drop column if exists id;
alter table public.business_profile add constraint business_profile_pkey primary key (org_id);

-- Dubblettskyddet för samtal från operatören och mejl gäller per organisation.
drop index if exists public.calls_external_id_idx;
create unique index if not exists calls_org_external_id_idx
  on public.calls (org_id, external_id) where external_id is not null;
drop index if exists public.calls_source_external_id;
create unique index if not exists calls_org_source_external_id_idx
  on public.calls (org_id, source, external_id) where external_id is not null;

-- Samma automation körs en gång per samtal, inom organisationen.
drop index if exists public.automation_runs_once;
create unique index if not exists automation_runs_once
  on public.automation_runs (org_id, automation_id, call_id);

-- Index för filtreringen på org_id.
create index if not exists calls_org_created_idx on public.calls (org_id, created_at desc);
create index if not exists agent_runs_org_created_idx on public.agent_runs (org_id, created_at desc);
create index if not exists automation_runs_org_created_idx on public.automation_runs (org_id, created_at desc);
create index if not exists prospects_org_created_idx on public.prospects (org_id, created_at desc);
create index if not exists subscriptions_org_idx on public.subscriptions (org_id);
create index if not exists subscriptions_customer_idx on public.subscriptions (customer_id);
-- agent_settings, automations och business_profile har org_id först i primärnyckeln.

-- ---------------------------------------------------------------------------
-- RLS: medlemmar läser och skriver sin organisations rader
-- ---------------------------------------------------------------------------

drop policy if exists tenant_all on public.calls;
create policy tenant_all on public.calls for all to authenticated
  using (public.is_member(org_id)) with check (public.is_member(org_id));

drop policy if exists tenant_all on public.agent_settings;
create policy tenant_all on public.agent_settings for all to authenticated
  using (public.is_member(org_id)) with check (public.is_member(org_id));

drop policy if exists tenant_all on public.agent_runs;
create policy tenant_all on public.agent_runs for all to authenticated
  using (public.is_member(org_id)) with check (public.is_member(org_id));

drop policy if exists tenant_all on public.automations;
create policy tenant_all on public.automations for all to authenticated
  using (public.is_member(org_id)) with check (public.is_member(org_id));

drop policy if exists tenant_all on public.automation_runs;
create policy tenant_all on public.automation_runs for all to authenticated
  using (public.is_member(org_id)) with check (public.is_member(org_id));

drop policy if exists tenant_all on public.prospects;
create policy tenant_all on public.prospects for all to authenticated
  using (public.is_member(org_id)) with check (public.is_member(org_id));

drop policy if exists tenant_all on public.business_profile;
create policy tenant_all on public.business_profile for all to authenticated
  using (public.is_member(org_id)) with check (public.is_member(org_id));

-- Prenumerationer skrivs bara av Stripe-webhooken (service role).
drop policy if exists tenant_select on public.subscriptions;
create policy tenant_select on public.subscriptions for select to authenticated
  using (org_id is not null and public.is_member(org_id));

-- ---------------------------------------------------------------------------
-- Lagring: inspelningarna ligger under "<org_id>/" i bucketen recordings.
-- Appen laddar upp och läser via signerade URL:er från servern, men
-- policyerna gör att en inloggad användare aldrig når en annan organisations filer.
-- ---------------------------------------------------------------------------

drop policy if exists recordings_select on storage.objects;
create policy recordings_select on storage.objects for select to authenticated
  using (bucket_id = 'recordings' and public.is_member_path(name));

drop policy if exists recordings_insert on storage.objects;
create policy recordings_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'recordings' and public.is_member_path(name));

drop policy if exists recordings_delete on storage.objects;
create policy recordings_delete on storage.objects for delete to authenticated
  using (bucket_id = 'recordings' and public.is_member_path(name));
