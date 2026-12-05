-- Lärande av användningen.
--
-- 1. call_feedback: säljarnas "stämmer det?" på signaler, värde, sammanfattning
--    och transkript. Raderna läggs till och ändras inte: den senaste per mål gäller.
-- 2. calls.search: fulltextsökning (svenska) över transkriptet och analysens
--    sammanfattning, så att liknande tidigare samtal kan hämtas före en ny analys.
-- 3. similar_calls(): de mest lika samtalen i en organisation som har ett känt
--    utfall (vunnen, förlorad, avfärdad) eller återkoppling.
-- 4. orgs.training_consent: om organisationens data får exporteras för träning
--    av en egen modell (scripts/export-training.ts). Av som standard.
--
-- Inget här kostar något eller anropar externa tjänster. Migrationen går att köra flera gånger.

-- ---------------------------------------------------------------------------
-- Samtycke till träning
-- ---------------------------------------------------------------------------

alter table public.orgs add column if not exists training_consent boolean not null default false;

-- ---------------------------------------------------------------------------
-- Återkoppling per samtal
-- ---------------------------------------------------------------------------

-- Gör att återkopplingen kan peka på (org_id, id), så att den aldrig hamnar på
-- en annan organisations samtal.
create unique index if not exists calls_org_id_id_idx on public.calls (org_id, id);

create table if not exists public.call_feedback (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs (id) on delete cascade,
  call_id uuid not null,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  kind text not null check (kind in ('signal', 'value', 'summary', 'transcript')),
  -- Vad som bedöms. För signaler {"index": 0, "type": "upsell"}, annars {}.
  target jsonb not null default '{}'::jsonb check (jsonb_typeof(target) = 'object'),
  verdict text not null check (verdict in ('correct', 'wrong')),
  -- Rättelsen, om någon. För värdet {"value_sek": 50000}.
  correction jsonb check (correction is null or jsonb_typeof(correction) = 'object'),
  created_at timestamptz not null default now(),
  foreign key (org_id, call_id) references public.calls (org_id, id) on delete cascade
);

create index if not exists call_feedback_org_call_idx on public.call_feedback (org_id, call_id, created_at desc);
create index if not exists call_feedback_org_created_idx on public.call_feedback (org_id, created_at desc);
create index if not exists call_feedback_call_idx on public.call_feedback (call_id);

alter table public.call_feedback enable row level security;

drop policy if exists tenant_all on public.call_feedback;
create policy tenant_all on public.call_feedback for all to authenticated
  using (public.is_member(org_id)) with check (public.is_member(org_id));

-- ---------------------------------------------------------------------------
-- Fulltextsökning över samtalen
--
-- En genererad kolumn skulle behöva ett uttryck över jsonb-listan med turer,
-- vilket kräver en egen funktion märkt immutable. En trigger är enklare att
-- ändra senare och räknas bara om när transkriptet eller analysen ändras.
-- ---------------------------------------------------------------------------

alter table public.calls add column if not exists search tsvector;

-- Sammanfattningen väger tyngst (A), transkriptets text därefter (B).
create or replace function public.call_search_vector(transcript jsonb, analysis jsonb)
returns tsvector
language sql
immutable
parallel safe
set search_path = ''
as $$
  select
    setweight(to_tsvector('swedish'::regconfig, coalesce(analysis ->> 'summary', '')), 'A')
    || setweight(
      to_tsvector(
        'swedish'::regconfig,
        coalesce(
          (
            select string_agg(t ->> 'text', ' ')
            from jsonb_array_elements(
              case when jsonb_typeof(transcript) = 'array' then transcript else '[]'::jsonb end
            ) as t
          ),
          ''
        )
      ),
      'B'
    );
$$;

create or replace function public.calls_search_refresh()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.search := public.call_search_vector(new.transcript, new.analysis);
  return new;
end;
$$;

drop trigger if exists calls_search_refresh on public.calls;
create trigger calls_search_refresh
  before insert or update of transcript, analysis on public.calls
  for each row execute function public.calls_search_refresh();

-- Fyller i kolumnen för samtal som fanns innan. Rör bara rader som saknar värdet.
update public.calls
  set search = public.call_search_vector(transcript, analysis)
  where search is null and (transcript is not null or analysis is not null);

create index if not exists calls_search_idx on public.calls using gin (search);

-- ---------------------------------------------------------------------------
-- Liknande samtal med känt utfall eller återkoppling
--
-- security invoker: inloggade användare går genom RLS på calls och
-- call_feedback. Servern (service role) går förbi RLS, så funktionen filtrerar
-- själv alltid på org.
-- ---------------------------------------------------------------------------

create or replace function public.similar_calls(
  org uuid,
  search_text text,
  exclude_call uuid default null,
  max_results integer default 3
)
returns table (
  id uuid,
  created_at timestamptz,
  file_name text,
  analysis jsonb,
  lead_status text,
  deal_value integer,
  rank real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select websearch_to_tsquery('swedish'::regconfig, coalesce(search_text, '')) as tsq
  )
  select c.id, c.created_at, c.file_name, c.analysis, c.lead_status, c.deal_value,
         ts_rank_cd(c.search, q.tsq) as rank
  from public.calls c, q
  where c.org_id = org
    and c.status = 'done'
    and c.analysis is not null
    and (exclude_call is null or c.id <> exclude_call)
    and c.search @@ q.tsq
    and (
      c.lead_status in ('won', 'lost', 'dismissed')
      or exists (
        select 1 from public.call_feedback f
        where f.org_id = c.org_id and f.call_id = c.id
      )
    )
  order by rank desc, c.created_at desc
  limit least(greatest(coalesce(max_results, 3), 1), 10);
$$;

revoke execute on function public.similar_calls(uuid, text, uuid, integer) from public, anon;
grant execute on function public.similar_calls(uuid, text, uuid, integer) to authenticated, service_role;
