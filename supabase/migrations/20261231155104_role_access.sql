-- The application can call narrowly scoped routines, never the backing tables.
create schema admin_access;
revoke all on schema admin_access from public, anon, authenticated;
grant usage on schema admin_access to oruvi_admin_auth;
alter default privileges in schema admin_access revoke execute on functions from public;

-- Version 1. Each catalog entry describes actions on this proof only.
create table admin_access.catalog (
  profile text primary key,
  version integer not null check (version = 1),
  actions text[] not null
);
insert into admin_access.catalog values
  ('super_admin', 1, array['proof.read','proof.track','access.change','recovery.decide']),
  ('administrator', 1, array['proof.read','proof.track']),
  ('sales', 1, array['proof.read']),
  ('finance', 1, array['proof.read']),
  ('operations', 1, array['proof.read','proof.track']),
  ('support', 1, array['proof.read']),
  ('auditor', 1, array['proof.read']);

-- Only hashes of separate server-derived capabilities are stored. A UUID, a
-- client claim or a caller-set GUC cannot impersonate another account.
create table admin_access.people (
  id uuid primary key,
  active boolean not null default true,
  epoch integer not null default 0,
  revision integer not null default 1,
  read_hash bytea unique not null check (octet_length(read_hash) = 32),
  change_hash bytea unique not null check (octet_length(change_hash) = 32 and read_hash <> change_hash)
);
create table admin_access.memberships (
  id uuid primary key,
  person uuid not null references admin_access.people,
  profile text not null references admin_access.catalog,
  organization uuid,
  cities text[] not null default '{}',
  national boolean not null default false,
  active boolean not null default true,
  check (array_position(cities, null) is null and not ('' = any(cities))),
  check (case when profile = 'super_admin' then
    organization is null and not national and cardinality(cities) = 0
  else organization is not null and national = (cardinality(cities) = 0) end)
);
create index on admin_access.memberships(person) where active;
create table admin_access.resources (
  id uuid primary key,
  organization uuid not null,
  city text not null,
  label text not null,
  owner_id uuid not null,
  assigned_id uuid,
  tracking text not null check (tracking in ('pending','reviewed')),
  diagnosis text not null,
  contract_cents integer not null check (contract_cents >= 0),
  payment text not null,
  commission_owner uuid not null,
  commission_cents integer not null check (commission_cents >= 0),
  transfer_cents integer not null check (transfer_cents >= 0)
);
create index on admin_access.resources(organization,city);
create table admin_access.audit (
  event_at timestamptz not null default clock_timestamp(),
  actor uuid not null,
  operation text not null,
  resource uuid not null,
  before_value jsonb,
  after_value jsonb
);
create index on admin_access.audit(event_at);
-- A write to this singleton orders all membership/account mutations, even
-- when two different administrators concurrently demote each other.
create table admin_access.guard (singleton boolean primary key check(singleton), revision bigint not null);
insert into admin_access.guard values (true,0);
alter table admin_access.guard enable row level security;
alter table admin_access.catalog enable row level security;
alter table admin_access.people enable row level security;
alter table admin_access.memberships enable row level security;
alter table admin_access.audit enable row level security;
alter table admin_access.resources enable row level security;
revoke all on all tables in schema admin_access from public, anon, authenticated, oruvi_admin_auth;

alter table admin_auth.accounts add column subject_id uuid;
create index on admin_auth.accounts(subject_id) where subject_id is not null;

-- Auth owns the identities. No grant on its tables or this predicate to the runtime.
-- Provisioning precedes the first QR. A replacement must already have exactly
-- one verified TOTP, matching the provider contract for an operational account.
create function admin_access.eligible(subject uuid, require_totp boolean) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (
    select from auth.users u
    where u.id = subject and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= statement_timestamp())
      and not u.is_anonymous and not u.is_sso_user
      and nullif(btrim(u.email),'') is not null and u.email_confirmed_at is not null
      and nullif(u.encrypted_password,'') is not null
      and u.raw_app_meta_data->'oruvi_admin' = 'true'::jsonb
      and (not require_totp or 1 = (
        select count(*) from auth.mfa_factors f
        where f.user_id = u.id and f.factor_type = 'totp' and f.status = 'verified'
      ))
  );
$$;

-- Operator-only, explicit, once per installation. No account or grant in the migration.
create function admin_access.bootstrap(subject uuid, read_hash bytea, change_hash bytea)
returns void language plpgsql security invoker set search_path = '' as $$
declare grant_id uuid := gen_random_uuid();
begin
  update admin_access.guard set revision = revision + 1;
  if exists(select from admin_access.people) then raise exception 'Already provisioned'; end if;
  if not admin_access.eligible(subject,false) then
    raise exception using errcode='23514', message='Ineligible administrator';
  end if;
  insert into admin_access.people(id,read_hash,change_hash) values(subject,read_hash,change_hash);
  insert into admin_access.memberships(id,person,profile) values(grant_id,subject,'super_admin');
  insert into admin_access.audit(actor,operation,resource,after_value)
    values(subject,'bootstrap',grant_id,jsonb_build_object('person',subject,'profile','super_admin','operator',session_user));
end $$;

create function admin_access.permits(subject uuid, permission text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select from admin_access.people p join admin_access.memberships m on p.id=m.person
    join admin_access.catalog c using(profile)
    where p.id=subject and p.active and m.active and permission=any(c.actions)
      and admin_access.eligible(p.id,false)
  );
$$;

create function admin_access.status(subject uuid, proof text, admission boolean default false)
returns table(active boolean, epoch integer, revision integer, member boolean, super_admin boolean)
language plpgsql security definer set search_path = '' as $$
begin
  -- Only the final admission needs to serialize with membership mutations.
  if admission then perform 1 from admin_access.guard for share; end if;
  return query select p.active,p.epoch,p.revision,admin_access.permits(p.id,'proof.read'),admin_access.permits(p.id,'access.change')
  from admin_access.people p where p.id=subject and p.read_hash=sha256(convert_to(proof,'UTF8'));
end $$;

create function admin_access.decide(proof text, generation integer, target uuid, accepted boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare reviewer uuid;
begin
  perform 1 from admin_access.guard for share;
  select id into reviewer from admin_access.people where active and epoch=generation
    and read_hash=sha256(convert_to(proof,'UTF8'));
  if reviewer is null or reviewer=target or not admin_access.permits(reviewer,'recovery.decide')
    or not admin_access.permits(target,'proof.read') then return false; end if;
  insert into admin_access.audit(actor,operation,resource,before_value,after_value)
    values(reviewer,'recovery.decide',target,'{"decision":"pending"}',jsonb_build_object('approved',accepted));
  return true;
end $$;

create function admin_access.change_membership(
  proof text, generation integer, command jsonb, new_read bytea, new_change bytea
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid;
  target uuid := (command->>'subject')::uuid;
  link uuid := (command->>'link')::uuid;
  kind text := command->>'kind';
  previous jsonb;
  following jsonb;
begin
  update admin_access.guard set revision = revision + 1;
  select id into actor_id from admin_access.people where active and epoch=generation
    and change_hash=sha256(convert_to(proof,'UTF8'));
  if actor_id is null or not admin_access.permits(actor_id,'access.change') or target is null then
    return false;
  end if;
  if kind in ('assign','enable') and not admin_access.eligible(target,false) then return false; end if;
  if kind in ('enable','disable') then
    select jsonb_build_object('active',active) into previous from admin_access.people
      where id=target and active=(kind='disable');
    if not found then return false; end if;
    update admin_access.people set active=(kind='enable'),
      epoch=epoch+case when kind='disable' then 1 else 0 end where id=target;
    following := jsonb_build_object('active',kind='enable');
  elsif kind in ('assign','remove','suspend') and link is not null then
    select to_jsonb(m) into previous from admin_access.memberships m where id=link and person=target;
    if kind='assign' then
      if exists (select from admin_access.memberships where id=link and person<>target)
        or not exists(select from admin_access.catalog where profile=command->>'profile')
        then return false; end if;
      insert into admin_access.people(id,read_hash,change_hash) values(target,new_read,new_change)
        on conflict (id) do nothing;
      insert into admin_access.memberships(id,person,profile,organization,cities,national)
        values(link,target,command->>'profile',(command->>'organization')::uuid,
          array(select jsonb_array_elements_text(command->'cities')),(command->>'national')::boolean)
        on conflict(id) do update set profile=excluded.profile, organization=excluded.organization,
          cities=excluded.cities, national=excluded.national, active=true;
    elsif previous is null then return false;
    elsif kind='remove' then
      delete from admin_access.memberships where id=link;
    else
      update admin_access.memberships set active=false where id=link;
    end if;
    select to_jsonb(m) into following from admin_access.memberships m where id=link;
  else return false;
  end if;

  if not exists (
    select from admin_access.people p join admin_access.memberships m on m.person=p.id
    where p.active and m.active and m.profile='super_admin'
      and admin_access.eligible(p.id,true)
  ) then raise exception using errcode='P1501',message='Last active administrator'; end if;
  update admin_access.people set revision=revision+1 where id=target;
  insert into admin_access.audit(actor,operation,resource,before_value,after_value)
    values(actor_id,'access.'||kind,coalesce(link,target),previous,following);
  return true;
exception when sqlstate 'P1501' or check_violation or invalid_parameter_value then
  -- The subtransaction rolls back the attempted mutation as well as its audit.
  return false;
end $$;

-- The projection owner is subject to RLS, has no login and cannot grant access.
do $$
begin
  if not exists (select from pg_roles where rolname='oruvi_access_projection') then
    create role oruvi_access_projection nologin noinherit nobypassrls;
  elsif exists (select from pg_roles where rolname='oruvi_access_projection'
    and (rolsuper or rolcanlogin or rolbypassrls or rolcreaterole or rolcreatedb or rolinherit)) then
    raise exception 'Unexpected projection role';
  end if;
end $$;
grant usage on schema admin_access to oruvi_access_projection;
grant select,update(tracking) on admin_access.resources to oruvi_access_projection;
grant insert on admin_access.audit to oruvi_access_projection;
create policy append_proof on admin_access.audit for insert to oruvi_access_projection
  with check(actor=nullif(current_setting('oruvi.actor',true),'')::uuid);

create function admin_access.begin_proof(proof text, generation integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare subject uuid;
begin
  perform 1 from admin_access.guard for share;
  select id into subject from admin_access.people where active and epoch=generation
    and read_hash=sha256(convert_to(proof,'UTF8')) and admin_access.eligible(id,false);
  return subject;
end $$;

-- Each row of the join must satisfy profile, organization, city AND ownership.
create function admin_access.matches(org uuid, location text, holder uuid, rep uuid, permission text)
returns text[] language sql stable security definer set search_path = '' as $$
  select array(
    select distinct m.profile from admin_access.memberships m
    join admin_access.catalog c using(profile)
    where m.person=nullif(current_setting('oruvi.actor',true),'')::uuid
      and m.active and permission=any(c.actions)
      and (m.profile='super_admin' or (
        m.organization=org and (m.national or location=any(m.cities))
        and (m.profile<>'sales' or m.person in (holder,rep))
      ))
  );
$$;
create policy read_proof on admin_access.resources for select to oruvi_access_projection
  using (cardinality(admin_access.matches(organization,city,owner_id,assigned_id,'proof.read'))>0);
create policy track_proof on admin_access.resources for update to oruvi_access_projection
  using (cardinality(admin_access.matches(organization,city,owner_id,assigned_id,'proof.track'))>0)
  with check (cardinality(admin_access.matches(organization,city,owner_id,assigned_id,'proof.track'))>0);

create function admin_access.proof(capability text, generation integer, selected uuid, tracking_value text)
returns setof jsonb language plpgsql security definer set search_path = '' as $$
declare
  prior_actor text := current_setting('oruvi.actor', true);
  subject uuid := admin_access.begin_proof(capability,generation);
  item admin_access.resources%rowtype;
  profiles text[];
  editable boolean;
  fields jsonb;
begin
  if subject is null then return; end if;
  perform set_config('oruvi.actor',subject::text,true);
  -- Every normal exit after setting the actor must restore the caller's context.
  -- Errors propagate and roll back the local setting with the statement.
  <<project_rows>>
  begin
    if tracking_value is not null then
      exit project_rows when selected is null or tracking_value not in ('pending','reviewed');
      select * into item from admin_access.resources where id=selected for update;
      exit project_rows when not found;
      update admin_access.resources set tracking=tracking_value where id=selected;
      exit project_rows when not found;
      insert into admin_access.audit(actor,operation,resource,before_value,after_value)
        values(subject,'proof.track',selected,jsonb_build_object('tracking',item.tracking),
               jsonb_build_object('tracking',tracking_value));
    end if;
    for item in select * from admin_access.resources where selected is null or id=selected order by id loop
      profiles := admin_access.matches(item.organization,item.city,item.owner_id,item.assigned_id,'proof.read');
      editable := cardinality(admin_access.matches(item.organization,item.city,item.owner_id,item.assigned_id,'proof.track'))>0;
      fields := jsonb_build_object('id',item.id,'label',item.label,'city',item.city,'organization',item.organization);
      if profiles && array['super_admin','administrator','operations','auditor'] then
        fields := fields || jsonb_build_object('tracking',item.tracking);
      end if;
      if profiles && array['super_admin','support','auditor'] then
        fields := fields || jsonb_build_object('diagnosis',item.diagnosis);
      end if;
      if profiles && array['super_admin','sales','finance','auditor'] then
        fields := fields || jsonb_build_object('contractCents',item.contract_cents,'payment',item.payment);
      end if;
      if profiles && array['super_admin','finance','auditor'] then
        fields := fields || jsonb_build_object('transferCents',item.transfer_cents,'commissionCents',item.commission_cents);
      elsif 'sales'=any(profiles) and item.commission_owner=subject then
        fields := fields || jsonb_build_object('commissionCents',item.commission_cents);
      end if;
      -- Record every read, including lists, multiple organizations and global access.
      insert into admin_access.audit(actor,operation,resource,after_value)
        values(subject,'proof.read',item.id,jsonb_build_object('organization',item.organization,'global','super_admin'=any(profiles)));
      return next jsonb_build_object('fields',fields,'profiles',profiles,'editable',editable);
    end loop;
  end project_rows;
  perform set_config('oruvi.actor', coalesce(prior_actor, ''), true);
end $$;

-- Only this function can read through the projection role. Restore ownership
-- boundaries before granting the runtime entry points.
grant oruvi_access_projection to current_user;
grant create on schema admin_access to oruvi_access_projection;
alter function admin_access.proof(text,integer,uuid,text) owner to oruvi_access_projection;
revoke create on schema admin_access from oruvi_access_projection;
revoke all on all functions in schema admin_access from public,anon,authenticated,oruvi_admin_auth;
grant execute on function admin_access.matches(uuid,text,uuid,uuid,text),
  admin_access.begin_proof(text,integer) to oruvi_access_projection;
grant execute on function admin_access.status(uuid,text,boolean),
  admin_access.proof(text,integer,uuid,text),
  admin_access.change_membership(text,integer,jsonb,bytea,bytea),
  admin_access.decide(text,integer,uuid,boolean) to oruvi_admin_auth;
revoke oruvi_access_projection from current_user;

-- Keep the existing pg_cron job and the exact 180-day cutoff.
create or replace function admin_auth.purge_expired() returns void language sql
security definer set search_path = '' as $$
  delete from admin_auth.audit where event_at <= statement_timestamp() - interval '4320 hours';
  delete from admin_access.audit where event_at <= statement_timestamp() - interval '4320 hours';
$$;
