-- Verksamhetsprofilen: en rad per installation, hela profilen som json.
create table if not exists business_profile (
  id text primary key default 'default',
  profile jsonb not null,
  updated_at timestamptz not null default now()
);
alter table business_profile enable row level security;
