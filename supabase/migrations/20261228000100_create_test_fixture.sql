create schema oruvi_test;
revoke all on schema oruvi_test from public, anon, authenticated;

create table oruvi_test.fixture (
  id uuid primary key,
  value text not null unique
);

alter table oruvi_test.fixture enable row level security;
revoke all on table oruvi_test.fixture from public, anon, authenticated;
