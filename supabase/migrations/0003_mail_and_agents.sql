-- Mejl analyseras som samtal: en rad per mejltråd, utan inspelning.
alter table public.calls drop constraint if exists calls_source_check;
alter table public.calls
  add constraint calls_source_check check (source in ('upload', 'telephony', 'email'));

-- Samma mejltråd analyseras bara en gång.
create unique index if not exists calls_source_external_id
  on public.calls (source, external_id) where external_id is not null;
