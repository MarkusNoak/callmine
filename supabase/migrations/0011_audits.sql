-- Samtalsrevisionen.
--
-- En revision är en omgång inspelade säljsamtal som en organisation (oftast en
-- presumtiv kund) skickar in, 30–50 stycken, och som Callmine sammanställer i en
-- rapport: hur mycket som glidit iväg, med citat, och vilka kunder som ska ringas i dag.
--
-- 1. audits: en rad per revision, per organisation, med RLS som i 0008.
--    share_token är en slumpad text för en publik länk (/r/<token>) som visar
--    rapporten utan inloggning. Servern slår upp den med service role; ingen
--    policy släpper in anon.
-- 2. calls.audit_id: vilken revision ett samtal hör till. Samtalet och revisionen
--    måste höra till samma organisation (sammansatt främmande nyckel).
--
-- Migrationen går att köra flera gånger.

-- ---------------------------------------------------------------------------
-- Revisionerna
-- ---------------------------------------------------------------------------

create table if not exists public.audits (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  status text not null default 'collecting' check (status in ('collecting', 'processing', 'done')),
  -- Tom tills någon skapar en delningslänk. Minst 20 tecken, så att den inte går att gissa.
  share_token text unique check (share_token is null or char_length(share_token) >= 20),
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists audits_org_created_idx on public.audits (org_id, created_at desc);
-- Gör att samtal kan peka på (org_id, id), så att ett samtal aldrig hamnar i en annan organisations revision.
create unique index if not exists audits_org_id_id_idx on public.audits (org_id, id);

alter table public.audits enable row level security;

drop policy if exists tenant_all on public.audits;
create policy tenant_all on public.audits for all to authenticated
  using (public.is_member(org_id)) with check (public.is_member(org_id));

-- ---------------------------------------------------------------------------
-- Samtalens revision
-- ---------------------------------------------------------------------------

alter table public.calls add column if not exists audit_id uuid;

-- Tas revisionen bort blir samtalen kvar som vanliga samtal. "set null (audit_id)"
-- nollar bara audit_id, inte org_id (Postgres 15 eller senare).
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'calls_audit_fk' and conrelid = 'public.calls'::regclass
  ) then
    alter table public.calls
      add constraint calls_audit_fk
      foreign key (org_id, audit_id) references public.audits (org_id, id)
      on delete set null (audit_id);
  end if;
end;
$$;

create index if not exists calls_audit_idx on public.calls (audit_id) where audit_id is not null;
