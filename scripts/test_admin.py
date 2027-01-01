"""Run the server against a fresh PostgreSQL 17 cluster and a loopback Auth fixture."""
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import tempfile
from psycopg import sql
from test_supabase import cluster, migrate_and_seed, SUPABASE, require
from test_access import verify, verify_audit


def migrate_as_operator(db):
    # Exercise the DDL with a non-superuser, even though the cluster owner
    # creates the disposable database and prepares the runtime login.
    with db.transaction():
        db.execute("create role migration_operator nologin nosuperuser nobypassrls createrole")
        db.execute("grant create on database first_db to migration_operator")
        db.execute("set local role migration_operator")
        require(db.execute("""select current_user = 'migration_operator' and not rolsuper
                              and not rolbypassrls from pg_roles where rolname=current_user""").fetchone()[0],
                "Expected a restricted migration operator")
        migrate_and_seed(db, SUPABASE / "migrations")
        require(db.execute("""
            select p.prosecdef and p.proconfig = array['search_path=""']
              and r.rolname='oruvi_access_projection' and not r.rolsuper and not r.rolbypassrls
              and not r.rolcanlogin and r.oid <> c.relowner and c.relrowsecurity
            from pg_proc p join pg_roles r on p.proowner=r.oid
            cross join pg_class c
            where p.oid='admin_access.proof(text,integer,uuid,text)'::regprocedure
              and c.oid='admin_access.resources'::regclass
        """).fetchone()[0], "Unsafe proof configuration, owner or RLS")
    print("REV-003 OK, migrations as NOSUPERUSER NOBYPASSRLS, restricted projection with empty search_path")


def integration():
    base = Path(tempfile.gettempdir()) / ("oruvi-" + secrets.token_hex(16))
    try:
        with cluster(base) as connect:
            with connect("first_db") as db:
                migrate_as_operator(db)
                password = secrets.token_hex(32)
                db.execute(sql.SQL("create role admin_test login noinherit password {} in role oruvi_admin_auth")
                           .format(sql.Literal(password)))
                for role in ("anon", "authenticated", "admin_test"):
                    require(not db.execute("select has_table_privilege(%s,'admin_auth.audit','SELECT')",
                                           (role,)).fetchone()[0], "Unexpected audit access")
                with db.transaction(force_rollback=True):
                    db.execute("""
                        do $$ begin
                          insert into admin_auth.audit(event_at, outcome, device, browser)
                          select statement_timestamp() - interval '4320 hours' + n * interval '1 millisecond',
                          'success', 'Tablet', 'Chrome' from generate_series(-1, 1) n;
                          perform admin_auth.purge_expired();
                          if (select count(*) from admin_auth.audit) <> 1 or
                             (select min(event_at) from admin_auth.audit) <= statement_timestamp() - interval '4320 hours'
                          then raise exception 'Unexpected retention cutoff'; end if;
                        end $$;
                    """)
                print("CT-002-024 OK, private audit with retention boundary")
                env = {**os.environ, "APP_ENV": "local", "ADMIN_ORIGIN": "http://127.0.0.1:3427",
                       "SUPABASE_URL": "http://127.0.0.1:3428", "ADMIN_STATE_KEY": secrets.token_hex(32),
                       "ADMIN_DB_URL": f"postgres://admin_test:{password}@127.0.0.1:{db.info.port}/first_db",
                       "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_synthetic",
                       "ADMIN_AUTH_SECRET": "sb_secret_synthetic", "NEXT_TELEMETRY_DISABLED": "1"}
                verify(db, env)
                for task in ("test:db", "test:browser"):
                    subprocess.run([shutil.which("pnpm"), "--filter", "@oruvi/admin", task],
                                   check=True, env=env, timeout=420)
                verify_audit(db)
                records = db.execute("select distinct outcome from admin_auth.audit").fetchall()
                require({"failure","success","blocked","logout","logout_all","recovery"} <=
                        {row[0] for row in records}, "Audit event missing")
                require(not db.execute("select count(*) from admin_auth.accounts where sealed_state "
                                       "like '%synthetic%'").fetchone()[0], "Unexpected cleartext")
    finally:
        require(not base.exists(), "Disposable cluster was not removed")


if __name__ == "__main__":
    integration()
