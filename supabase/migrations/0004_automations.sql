-- Automationer: regler som täpper till luckorna där affärer tappas.
create table if not exists public.automations (
  id text primary key,
  created_at timestamptz not null default now(),
  name text not null,
  enabled boolean not null default true,
  trigger jsonb not null,
  conditions jsonb not null default '{}'::jsonb,
  actions jsonb not null default '[]'::jsonb
);

create table if not exists public.automation_runs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  automation_id text not null,
  call_id uuid references public.calls (id) on delete cascade,
  summary text not null
);
create index if not exists automation_runs_created_at_idx on public.automation_runs (created_at desc);
create unique index if not exists automation_runs_once on public.automation_runs (automation_id, call_id);

alter table public.automations enable row level security;
alter table public.automation_runs enable row level security;
