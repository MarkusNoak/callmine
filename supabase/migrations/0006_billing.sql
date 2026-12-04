-- Prenumerationer från Stripe och demoförfrågningar från sajten.
create table if not exists subscriptions (
  id text primary key,
  customer_id text not null,
  status text not null,
  plan text,
  seats int not null default 1,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists demo_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  company text not null,
  email text not null,
  sellers int,
  stack text
);

-- Bara servern (service role) läser och skriver.
alter table subscriptions enable row level security;
alter table demo_requests enable row level security;
