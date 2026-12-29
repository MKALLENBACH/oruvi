-- Only the trusted server assumes this role. No login or membership is provisioned here.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'oruvi_admin_auth') then
    create role oruvi_admin_auth nologin;
  end if;
end $$;

create schema admin_auth;
revoke all on schema admin_auth from public, anon, authenticated;
grant usage on schema admin_auth to oruvi_admin_auth;

-- A single locked aggregate serializes failures, device admission and one-time codes.
create table admin_auth.accounts (
  account_key text primary key check (account_key ~ '^[0-9a-f]{64}$'),
  sealed_state text,
  touched_at timestamptz not null default clock_timestamp()
);

create table admin_auth.audit (
  event_at timestamptz not null default clock_timestamp(),
  account_id uuid,
  outcome text not null check (outcome in
    ('success','failure','blocked','logout','logout_all','expired','replaced',
     'recovery','approved','denied','unavailable')),
  ip inet,
  device varchar(20) not null,
  browser varchar(20) not null
);
create index on admin_auth.audit (event_at);
alter table admin_auth.accounts enable row level security;
alter table admin_auth.audit enable row level security;
revoke all on all tables in schema admin_auth from public, anon, authenticated;
grant select, insert, update on admin_auth.accounts to oruvi_admin_auth;
grant insert on admin_auth.audit to oruvi_admin_auth;
create policy server_state on admin_auth.accounts for all to oruvi_admin_auth
  using (true) with check (true);
create policy server_append on admin_auth.audit for insert to oruvi_admin_auth
  with check (true);

create function admin_auth.purge_expired() returns void language sql
security definer set search_path = '' as $$
  delete from admin_auth.audit where event_at <= statement_timestamp() - interval '4320 hours';
$$;
revoke all on function admin_auth.purge_expired() from public, anon, authenticated;
grant execute on function admin_auth.purge_expired() to oruvi_admin_auth;

-- Disposable PostgreSQL does not ship with pg_cron. The server also runs this sweep.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('oruvi-admin-retention', '* * * * *', 'select admin_auth.purge_expired()');
  end if;
end $$;
