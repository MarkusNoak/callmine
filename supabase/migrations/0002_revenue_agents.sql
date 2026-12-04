-- Affärsvärde, säljare, telefonikälla och CRM-koppling per samtal.
alter table public.calls
  add column if not exists source text not null default 'upload'
    check (source in ('upload', 'telephony')),
  add column if not exists external_id text,
  add column if not exists seller_name text,
  add column if not exists seller_email text,
  add column if not exists customer_phone text,
  add column if not exists deal_value integer,
  add column if not exists lead_status_changed_at timestamptz,
  add column if not exists crm_ref text;

-- Samma samtal från operatören ska bara läggas in en gång.
create unique index if not exists calls_external_id_idx
  on public.calls (external_id) where external_id is not null;
create index if not exists calls_created_at_idx on public.calls (created_at desc);

-- Vilka agenter som är påslagna. Saknas en rad gäller agentens standardläge.
create table if not exists public.agent_settings (
  agent text primary key,
  enabled boolean not null,
  updated_at timestamptz not null default now()
);

-- Allt agenterna gjort, kopplat till samtalet det gällde.
create table if not exists public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  call_id uuid references public.calls (id) on delete cascade,
  agent text not null,
  status text not null
    check (status in ('done', 'needs_approval', 'skipped', 'failed')),
  summary text not null,
  payload jsonb
);

create index if not exists agent_runs_created_at_idx on public.agent_runs (created_at desc);
create index if not exists agent_runs_call_idx on public.agent_runs (call_id);

-- RLS på utan policyer: bara servern kommer åt datan.
alter table public.agent_settings enable row level security;
alter table public.agent_runs enable row level security;
