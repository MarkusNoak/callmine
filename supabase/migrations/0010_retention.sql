-- Gallring och radering (GDPR).
--
-- 1. orgs: hur länge ljudet och transkripten sparas, per organisation.
--    audio_retention_days: standard 30 dagar, null = spara tills vidare.
--    transcript_retention_days: standard null = spara tills vidare.
-- 2. privacy_log: vad som gallrats och raderats, av vem och när. Läses av
--    organisationens medlemmar (och därmed administratörerna).
-- 3. expired_audio(): vilka inspelningar som passerat organisationens gräns.
-- 4. purge_expired(): gallrar det som går att göra säkert i SQL.
--
-- Själva ljudfilerna raderas INTE här. Supabase avråder från att radera i
-- storage.objects med SQL: raden försvinner men filen blir kvar i bucketen
-- (föräldralös). Därför gör /api/cron/retention så här, per organisation:
--   a) läser expired_audio() och raderar filerna via Storage-API:t (service role),
--   b) anropar purge_expired(), som nollställer storage_path för samtal vars fil
--      inte längre finns i storage.objects, tömmer gamla transkript och loggar.
-- En fil som inte gick att radera behåller sin sökväg och försöks igen nästa natt.
--
-- Inget här kostar något eller anropar externa tjänster. Migrationen går att köra flera gånger.

-- ---------------------------------------------------------------------------
-- Inställningar per organisation
-- ---------------------------------------------------------------------------

alter table public.orgs add column if not exists audio_retention_days integer default 30;
alter table public.orgs add column if not exists transcript_retention_days integer default null;
alter table public.orgs add column if not exists retention_updated_at timestamptz;

alter table public.orgs drop constraint if exists orgs_audio_retention_days_check;
alter table public.orgs add constraint orgs_audio_retention_days_check
  check (audio_retention_days is null or audio_retention_days between 1 and 3650);
alter table public.orgs drop constraint if exists orgs_transcript_retention_days_check;
alter table public.orgs add constraint orgs_transcript_retention_days_check
  check (transcript_retention_days is null or transcript_retention_days between 1 and 3650);

-- Ett samtal vars ljud gallrats har ingen sökväg kvar.
alter table public.calls alter column storage_path drop not null;

-- Gallringen letar efter gamla samtal med ljud eller transkript kvar.
create index if not exists calls_org_audio_created_idx
  on public.calls (org_id, created_at) where storage_path is not null and storage_path <> '';
create index if not exists calls_org_transcript_created_idx
  on public.calls (org_id, created_at) where transcript is not null;

-- ---------------------------------------------------------------------------
-- Logg över gallring och radering
-- ---------------------------------------------------------------------------

create table if not exists public.privacy_log (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs (id) on delete cascade,
  action text not null check (action in (
    'purge_audio',          -- ljud gallrat efter organisationens gräns
    'purge_transcript',     -- transkript tömt efter organisationens gräns
    'delete_call',          -- ett samtal raderat på begäran
    'delete_customer',      -- alla samtal med en kund raderade på begäran
    'retention_changed'     -- gallringstiderna ändrade
  )),
  -- Samtalet finns oftast inte kvar, så ingen främmande nyckel.
  call_id uuid,
  -- Vem som gjorde det. Tomt för den schemalagda gallringen.
  actor uuid references auth.users (id) on delete set null,
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now()
);

create index if not exists privacy_log_org_created_idx on public.privacy_log (org_id, created_at desc);

alter table public.privacy_log enable row level security;

-- Medlemmar (även administratörer) läser sin organisations logg.
drop policy if exists privacy_log_select on public.privacy_log;
create policy privacy_log_select on public.privacy_log for select to authenticated
  using (public.is_member(org_id));

-- Administratörer skriver rader i eget namn. Ingen får ändra eller ta bort rader;
-- de försvinner bara med organisationen.
drop policy if exists privacy_log_insert on public.privacy_log;
create policy privacy_log_insert on public.privacy_log for insert to authenticated
  with check (public.is_admin(org_id) and actor = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Vilka inspelningar som ska gallras
--
-- Bara för servern (service role). Mejl har tom sökväg och räknas inte.
-- ---------------------------------------------------------------------------

create or replace function public.expired_audio(org uuid default null, max_rows integer default 1000)
returns table (org_id uuid, call_id uuid, storage_path text)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.org_id, c.id, c.storage_path
  from public.calls c
  join public.orgs o on o.id = c.org_id
  where (org is null or c.org_id = org)
    and o.audio_retention_days is not null
    and c.storage_path is not null
    and c.storage_path <> ''
    and c.created_at < now() - make_interval(days => o.audio_retention_days)
  order by c.created_at
  limit least(greatest(coalesce(max_rows, 1000), 1), 5000);
$$;

revoke execute on function public.expired_audio(uuid, integer) from public, anon, authenticated;
grant execute on function public.expired_audio(uuid, integer) to service_role;

-- ---------------------------------------------------------------------------
-- Gallringen
--
-- 1. Samtal äldre än ljudgränsen vars fil inte längre finns i bucketen
--    recordings (raderad via Storage-API:t) får storage_path = null.
-- 2. Samtal äldre än transkriptgränsen får transcript = null. Analysen,
--    signalerna och samtalsmåtten (voice_metrics) står kvar. Söktriggern från
--    0009 räknar om calls.search, så transkriptets ord försvinner även ur sökningen.
-- 3. En rad per organisation och åtgärd i privacy_log, med antal samtal.
--
-- Returnerar en sammanfattning: {"<org_id>": {"audio": n, "transcripts": n}}.
-- ---------------------------------------------------------------------------

create or replace function public.purge_expired(org uuid default null)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  result jsonb := '{}'::jsonb;
  r record;
  audio_ids uuid[];
  transcript_ids uuid[];
begin
  for r in
    select o.id, o.audio_retention_days, o.transcript_retention_days
    from public.orgs o
    where (org is null or o.id = org)
      and (o.audio_retention_days is not null or o.transcript_retention_days is not null)
  loop
    audio_ids := '{}';
    transcript_ids := '{}';

    if r.audio_retention_days is not null then
      with gone as (
        update public.calls c
          set storage_path = null
          where c.org_id = r.id
            and c.storage_path is not null
            and c.storage_path <> ''
            and c.created_at < now() - make_interval(days => r.audio_retention_days)
            and not exists (
              select 1 from storage.objects so
              where so.bucket_id = 'recordings' and so.name = c.storage_path
            )
          returning c.id
      )
      select coalesce(array_agg(id), '{}') into audio_ids from gone;
    end if;

    if r.transcript_retention_days is not null then
      with cleared as (
        update public.calls c
          set transcript = null
          where c.org_id = r.id
            and c.transcript is not null
            and c.created_at < now() - make_interval(days => r.transcript_retention_days)
          returning c.id
      )
      select coalesce(array_agg(id), '{}') into transcript_ids from cleared;
    end if;

    if cardinality(audio_ids) > 0 then
      insert into public.privacy_log (org_id, action, details)
        values (r.id, 'purge_audio', jsonb_build_object(
          'calls', cardinality(audio_ids),
          'retention_days', r.audio_retention_days,
          'call_ids', to_jsonb(audio_ids[1:200])
        ));
    end if;
    if cardinality(transcript_ids) > 0 then
      insert into public.privacy_log (org_id, action, details)
        values (r.id, 'purge_transcript', jsonb_build_object(
          'calls', cardinality(transcript_ids),
          'retention_days', r.transcript_retention_days,
          'call_ids', to_jsonb(transcript_ids[1:200])
        ));
    end if;

    if cardinality(audio_ids) > 0 or cardinality(transcript_ids) > 0 then
      result := result || jsonb_build_object(
        r.id::text,
        jsonb_build_object('audio', cardinality(audio_ids), 'transcripts', cardinality(transcript_ids))
      );
    end if;
  end loop;
  return result;
end;
$$;

revoke execute on function public.purge_expired(uuid) from public, anon, authenticated;
grant execute on function public.purge_expired(uuid) to service_role;

-- Bara administratörer får radera samtal. Den breda tenant-policyn på calls
-- gäller fortfarande för läsning och skrivning; en restriktiv policy läggs ovanpå.
drop policy if exists calls_delete_admin_only on public.calls;
create policy calls_delete_admin_only on public.calls as restrictive for delete to authenticated
  using (public.is_admin(org_id));
