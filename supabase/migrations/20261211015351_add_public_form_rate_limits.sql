create table public.form_rate_limits (
  id uuid primary key default gen_random_uuid(),
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index form_rate_limits_ip_created_idx on public.form_rate_limits(ip_hash,created_at desc);
alter table public.form_rate_limits enable row level security;
revoke all on public.form_rate_limits from anon, authenticated;
