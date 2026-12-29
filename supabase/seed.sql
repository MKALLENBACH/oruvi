insert into oruvi_test.fixture (id, value) values
  ('00000000-0000-4000-8000-000000000001', 'alpha'),
  ('00000000-0000-4000-8000-000000000002', 'beta')
on conflict (id) do update set value = excluded.value
where fixture.value is distinct from excluded.value;
