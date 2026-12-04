-- Samtal: en rad per uppladdad inspelning, med transkript, röstmått och analys.
create table if not exists public.calls (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  file_name text not null,
  storage_path text not null,
  status text not null default 'uploaded'
    check (status in ('uploaded', 'transcribing', 'analyzing', 'done', 'failed')),
  error text,
  language text,
  duration_seconds numeric,
  transcript jsonb,
  voice_metrics jsonb,
  analysis jsonb,
  score integer,
  is_lead boolean not null default false,
  lead_status text not null default 'new'
    check (lead_status in ('new', 'contacted', 'won', 'lost', 'dismissed'))
);

create index if not exists calls_score_idx on public.calls (score desc nulls last);

-- RLS på utan policyer: bara servern (secret key) kommer åt datan.
alter table public.calls enable row level security;

-- Privat bucket för inspelningarna. Uppladdning sker via signerade URL:er.
insert into storage.buckets (id, name, public)
values ('recordings', 'recordings', false)
on conflict (id) do nothing;
