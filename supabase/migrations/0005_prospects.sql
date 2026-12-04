-- Prospekt: bolag att kontakta, från tips i samtalen, liknande bolag eller manuellt inlagda.
create table if not exists prospects (
  id text primary key,
  created_at timestamptz not null default now(),
  company text not null,
  source text not null check (source in ('referral', 'lookalike', 'manual')),
  relation text,
  why text not null default '',
  quote text,
  from_call_id uuid references calls (id) on delete set null,
  seller text,
  industry text,
  fit int not null default 50,
  opener text not null default '',
  status text not null default 'new' check (status in ('new', 'contacted', 'meeting', 'dismissed')),
  -- Underlag för intresseavvägningen enligt GDPR vid kontakt med företagsadresser.
  legal_basis text not null default 'Berättigat intresse: B2B-kontakt med relevant erbjudande',
  opted_out boolean not null default false
);
alter table prospects enable row level security;
