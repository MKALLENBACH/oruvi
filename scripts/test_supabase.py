"""PostgreSQL 17 integration tests. The only target is a new cluster owned by this run."""
from contextlib import contextmanager
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile

import psycopg

SUPABASE = Path(__file__).resolve().parents[1] / "supabase"
EXPECTED = [
    ("00000000-0000-4000-8000-000000000001", "alpha"),
    ("00000000-0000-4000-8000-000000000002", "beta"),
]
EXPECTED_COLUMNS = [
    ("fixture", "id", "uuid", "NO", None),
    ("fixture", "value", "text", "NO", None),
]


def require(condition, reason):
    if not condition:
        raise RuntimeError(reason)


@contextmanager
def cluster(base):
    # Prevent libpq from inheriting alternate addresses, service files or options.
    require(not any(key.upper().startswith("PG") for key in os.environ),
            "Run with a clean environment (remove PG* overrides)")
    if os.name == "nt":
        # Inherit the per-user temp ACL for the restricted Windows postgres process.
        base.mkdir()
    else:
        base.mkdir(mode=0o700)
    data = base / "data"

    def run(*args):
        subprocess.run(args, cwd=base, check=True, stdout=subprocess.DEVNULL,
                       timeout=180, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))

    try:
        password = secrets.token_hex(32)
        secret = base / "pw"
        secret.write_text(password, encoding="ascii")
        run("initdb", "-D", data, "-U", "postgres", "--pwfile=" + str(secret),
            "--auth=scram-sha-256", "--locale=C", "-E", "UTF8", "--no-sync")
        secret.unlink()
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        with (data / "postgresql.conf").open("a", encoding="ascii") as config:
            config.write("\nunix_socket_directories = ''\n")
        run("pg_ctl", "-D", data, "-o", f"-h 127.0.0.1 -p {port}",
            "-l", base / "server.log", "-w", "start")

        def connect(name):
            return psycopg.connect(host="127.0.0.1", port=port, user="postgres",
                                   password=password, dbname=name, autocommit=True,
                                   connect_timeout=10, sslmode="disable")

        with connect("postgres") as admin:
            path = admin.execute("show data_directory").fetchone()[0]
            require(data.samefile(path), "Unexpected PostgreSQL instance")
            require(admin.info.server_version // 10000 == 17, "PostgreSQL 17 required")
            admin.execute("create role anon")
            admin.execute("create role authenticated")
            for name in ("first_db", "second_db", "negative_db"):
                admin.execute(psycopg.sql.SQL("create database {} template template0")
                              .format(psycopg.sql.Identifier(name)))
        yield connect
    finally:
        if (data / "postmaster.pid").exists():
            run("pg_ctl", "-D", data, "-m", "fast", "-w", "stop")
        shutil.rmtree(base)


class MigrationError(RuntimeError):
    pass


def migrate_and_seed(db, directory):
    # Only the disposable cluster needs a stand-in for the provider-owned schema.
    db.execute("""
        create schema auth;
        create table auth.users (
          id uuid primary key, email text, email_confirmed_at timestamptz, encrypted_password text,
          raw_app_meta_data jsonb, raw_user_meta_data jsonb, deleted_at timestamptz,
          banned_until timestamptz, is_anonymous boolean default false, is_sso_user boolean default false
        );
        create table auth.mfa_factors (
          id uuid primary key default gen_random_uuid(), user_id uuid references auth.users on delete cascade,
          factor_type text not null, status text not null
        );
    """)
    for path in sorted(directory.glob("*.sql")):
        try:
            db.execute(path.read_text(encoding="utf8"))
        except psycopg.Error as error:
            raise MigrationError(path.name, error.sqlstate) from None
    db.execute((SUPABASE / "seed.sql").read_text(encoding="utf8"))


def rows(db):
    result = db.execute("select id::text, value from oruvi_test.fixture order by id").fetchall()
    require(result == EXPECTED, "Unexpected fixture, order or count")
    return result


def isolation(db):
    for role in ("anon", "authenticated"):
        with db.transaction(force_rollback=True):
            db.execute(psycopg.sql.SQL("set local role {}").format(psycopg.sql.Identifier(role)))
            try:
                db.execute("select * from oruvi_test.fixture")
            except psycopg.errors.InsufficientPrivilege:
                continue
            raise RuntimeError("Unexpected client access")
    # Exercise RLS independently of schema and table grants. Roll back all grants.
    with db.transaction(force_rollback=True):
        db.execute("grant usage on schema oruvi_test to anon")
        db.execute("grant select on oruvi_test.fixture to anon")
        db.execute("set local role anon")
        require(not db.execute("select * from oruvi_test.fixture").fetchall(), "RLS leaked rows")


def snapshot(db, *, diverge=False, drop_unique=False):
    migrate_and_seed(db, SUPABASE / "migrations")
    first = rows(db)
    db.execute((SUPABASE / "seed.sql").read_text(encoding="utf8"))
    require(rows(db) == first, "Seed changed on second run")
    isolation(db)
    if diverge:
        # Only the second, already validated disposable copy is changed.
        db.execute("alter table oruvi_test.fixture add column probe integer")
    if drop_unique:
        # Both disposable copies must lose the same key, regardless of its name.
        names = db.execute("""
            select conname from pg_constraint
            where conrelid = 'oruvi_test.fixture'::regclass and contype = 'u'
        """).fetchall()
        require(len(names) == 1, "Expected one unique constraint before the probe")
        db.execute(psycopg.sql.SQL("alter table oruvi_test.fixture drop constraint {}")
                   .format(psycopg.sql.Identifier(names[0][0])))
    columns = db.execute("""
        select table_name, column_name, data_type, is_nullable, column_default
        from information_schema.columns where table_schema = 'oruvi_test'
        order by table_name, ordinal_position
    """).fetchall()
    # Match the entire key, so a composite key cannot satisfy a single-column contract.
    constraints = db.execute("""
        select r.relname, c.contype::text, a.attname, pg_get_constraintdef(c.oid)
        from pg_constraint c
        join pg_class r on r.oid = c.conrelid
        left join pg_attribute a on a.attrelid = c.conrelid and c.conkey = array[a.attnum]
        where c.connamespace = 'oruvi_test'::regnamespace
        order by 1, 2, 3, 4
    """).fetchall()
    # A constraint's backing index inherits its name. Compare the constraint above instead.
    tables = db.execute("""
        select relname, relkind, relrowsecurity, relforcerowsecurity, relacl::text
        from pg_class r where relnamespace = 'oruvi_test'::regnamespace
        and not exists (select from pg_constraint c
                        where c.conindid = r.oid and c.contype in ('p', 'u'))
        order by relname
    """).fetchall()
    policies = db.execute("""
        select tablename, policyname, roles, cmd, qual, with_check
        from pg_policies where schemaname = 'oruvi_test' order by tablename, policyname
    """).fetchall()
    require(not policies, "Unexpected access policy")
    require(db.execute("select relrowsecurity from pg_class where oid = "
                       "'oruvi_test.fixture'::regclass").fetchone() == (True,), "RLS disabled")
    return columns, constraints, tables, policies, first


def invalid_migration(db):
    with tempfile.TemporaryDirectory() as tmp:
        directory = shutil.copytree(SUPABASE / "migrations", Path(tmp) / "migrations")
        invalid = directory / "99999999999999_invalid.sql"
        invalid.write_text("select from ;", encoding="ascii")
        try:
            migrate_and_seed(db, directory)
        except MigrationError as error:
            require(error.args == (invalid.name, "42601"), "Wrong migration or SQL error")
            require(db.execute("select count(*) from oruvi_test.fixture").fetchone() == (0,),
                    "Seed executed after migration failure")
            print("CT-001-017 OK", invalid.name, "42601, 0 rows")
        else:
            raise RuntimeError("Invalid migration accepted")


class SchemaMismatch(RuntimeError):
    pass


def validate_fixture(state):
    columns, constraints, *_ = state
    if columns != EXPECTED_COLUMNS:
        raise SchemaMismatch("Column mismatch")
    keys = [(kind, column) for table, kind, column, _ in constraints
            if table == "fixture" and kind in ("p", "u")]
    if ("p", "id") not in keys:
        raise SchemaMismatch("Missing PRIMARY KEY(id)")
    if ("u", "value") not in keys:
        raise SchemaMismatch("Missing UNIQUE(value)")
    require(len(keys) == 2, "Unexpected fixture key")


def rebuild(*, diverge=False, drop_unique=False):
    base = Path(tempfile.gettempdir()) / ("oruvi-" + secrets.token_hex(16))
    try:
        with cluster(base) as connect:
            if not diverge and not drop_unique:
                with connect("negative_db") as db:
                    invalid_migration(db)
            with connect("first_db") as db:
                left = snapshot(db, drop_unique=drop_unique)
            with connect("second_db") as db:
                right = snapshot(db, diverge=diverge, drop_unique=drop_unique)
            if drop_unique:
                require(left == right, "Expected identical copies without UNIQUE(value)")
            if diverge:
                probe = ("fixture", "probe", "integer", "YES", None)
                require(right[0] == [*left[0], probe] and right[1:] == left[1:],
                        "Expected only the probe column to differ")
            validate_fixture(left)
            validate_fixture(right)
            require(left == right, "Schema or fixture mismatch")
    finally:
        require(not base.exists(), "Disposable cluster was not removed")


def missing_unique_regression():
    try:
        rebuild(drop_unique=True)
    except SchemaMismatch as error:
        require(error.args == ("Missing UNIQUE(value)",), "Unexpected mismatch")
        print("CT-001-026 OK, missing UNIQUE(value) rejected in identical copies, cluster removed")
    else:
        raise RuntimeError("Both databases without UNIQUE(value) were accepted")


if __name__ == "__main__":
    require(len(sys.argv) == 1, "This test does not accept a target or arguments")
    rebuild()
    print("CT-001-018 OK, two independent databases, RLS and client isolation OK")
    print("CT-001-026 control OK, cluster removed")
    try:
        rebuild(diverge=True)
    except SchemaMismatch as error:
        require(error.args == ("Column mismatch",), "Unexpected mismatch")
        print("CT-001-026 OK, column mismatch rejected, cluster removed")
    else:
        raise RuntimeError("Divergent schemas accepted")
    missing_unique_regression()
