"""Exercise the same restricted SQL entry points as Next, only in test_admin's cluster."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import hmac
from threading import Barrier
from uuid import UUID

import psycopg
from psycopg.types.json import Jsonb
from test_supabase import require


def uid(i):
    return f"00000000-0000-4000-8000-{i:012d}"


def grant(i, role, org=201, cities=("Canoas",), link=None):
    full = role == "super_admin"
    return dict(kind="assign", subject=uid(i), profile=role, link=link or uid(300 + i),
                organization=None if full else uid(org), cities=[] if full else list(cities),
                national=not full and not cities)


def verify_actor_context(db, url, proof):
    def actor(conn):
        return conn.execute("select current_setting('oruvi.actor',true)").fetchone()[0]

    def call(conn, person, record, value=None):
        return [row[0]["fields"] for row in conn.execute(
            "select proof from admin_access.proof(%s,0,%s,%s)",
            (proof(person), uid(record) if record else None, value))]

    # Keep the physical connection and transaction open across principals.
    # Checking only after COMMIT would hide leaked transaction-local settings.
    with psycopg.connect(url, sslmode="disable", autocommit=True) as app:
        with app.transaction():
            app.execute("set local role oruvi_admin_auth")
            require(actor(app) is None, "Unexpected initial actor")
            require(call(app, 1, 105) and actor(app) == "", "Initial actor not cleared")
            app.execute("select set_config('oruvi.actor',%s,true)", (uid(1),))
            require(call(app, 2, 101, "pending") and actor(app) == uid(1), "Write leaked actor")
            for record, value in ((None, "pending"), (101, "invalid"), (105, "reviewed")):
                require(not call(app, 2, record, value) and actor(app) == uid(1),
                        "Early exit changed the previous actor")
            require(not call(app, 2, 105) and actor(app) == uid(1), "Inherited global scope")
            support = call(app, 6, 101)
            require(len(support) == 1 and "diagnosis" in support[0] and "tracking" not in support[0]
                    and actor(app) == uid(1), "Cross-user projection or actor leak")
        with app.transaction():
            app.execute("set local role oruvi_admin_auth")
            require(not actor(app) and not call(app, 2, 105) and not actor(app),
                    "Actor escaped into a later transaction")

    # Force an error after the write and its audit. The savepoint must undo
    # both operations and restore the caller's actor without swallowing errors.
    with db.transaction(force_rollback=True):
        db.execute("""alter table admin_access.audit add constraint reject_probe_read
                      check (operation <> 'proof.read') not valid""")
        before = db.execute("select count(*) from admin_access.audit").fetchone()
        db.execute("select set_config('oruvi.actor',%s,true)", (uid(6),))
        with db.transaction(force_rollback=True):
            db.execute("set local role oruvi_admin_auth")
            try:
                with db.transaction():
                    call(db, 2, 101, "reviewed")
            except psycopg.errors.CheckViolation as error:
                require(error.diag.constraint_name == "reject_probe_read", "Unexpected proof exception")
            else:
                raise AssertionError("Projection swallowed the audit exception")
            require(actor(db) == uid(6), "Exception leaked actor")
        require(db.execute("select tracking from admin_access.resources where id=%s",
                           (uid(101),)).fetchone() == ("pending",), "Tracking was not rolled back")
        require(db.execute("select count(*) from admin_access.audit").fetchone() == before,
                "Audit was not rolled back")
    print("REV-003 OK, actor restored on success, early exit and exception, rollback and connection reuse")


def verify(db, env):
    url = env["ADMIN_DB_URL"]
    require(url.startswith("postgres://admin_test:") and
            url.endswith(f"@127.0.0.1:{db.info.port}/first_db"), "Unexpected test destination")
    key = bytes.fromhex(env["ADMIN_STATE_KEY"])

    def proof(i, mode="read"):
        message = f"access-v1:{mode}:{uid(i)}".encode()
        return hmac.digest(key, message, "sha256").hex()

    def hashes(i):
        return tuple(sha256(proof(i, mode).encode()).digest() for mode in ("read", "change"))

    def change(actor, command, barrier=None, elevated=True):
        target = int(command["subject"][-12:])
        with psycopg.connect(url, sslmode="disable") as app:
            app.execute("set local role oruvi_admin_auth")
            app.execute("set local statement_timeout='12s'")
            if barrier:
                barrier.wait(10)
            return app.execute("select admin_access.change_membership(%s,0,%s,%s,%s)",
                               (proof(actor, "change" if elevated else "read"),
                                Jsonb(command), *hashes(target))).fetchone()[0]

    def read(i, record=None, value=None):
        with db.transaction():
            db.execute("set local role oruvi_admin_auth")
            rows = db.execute("select proof from admin_access.proof(%s,0,%s,%s)",
                              (proof(i) if i else None, uid(record) if record else None, value))
            return [r[0]["fields"] for r in rows]

    def identity(i):
        db.execute("""insert into auth.users(id,email,email_confirmed_at,encrypted_password,raw_app_meta_data)
                      values(%s,%s,now(),'synthetic','{"oruvi_admin":true}')""",
                   (uid(i), f"role{i}@example.invalid"))
        db.execute("insert into auth.mfa_factors(user_id,factor_type,status) values(%s,'totp','verified')",
                   (uid(i),))

    for i in range(1, 20):
        identity(i)
    for absent in (21, 22):
        if absent == 22:
            identity(absent)
            db.execute("""update auth.users set raw_app_meta_data='{}',raw_user_meta_data='{"oruvi_admin":true}'
                          where id=%s""", (uid(absent),))
        try:
            with db.transaction(force_rollback=True):
                db.execute("select admin_access.bootstrap(%s,%s,%s)", (uid(absent), *hashes(absent)))
        except psycopg.errors.CheckViolation:
            continue
        raise AssertionError("REV-001: bootstrap accepted an ineligible identity")
    # Explicit first provision must still allow the initial QR enrollment.
    db.execute("delete from auth.mfa_factors where user_id=%s", (uid(1),))
    db.execute("select admin_access.bootstrap(%s,%s,%s)", (uid(1), *hashes(1)))
    db.execute("insert into auth.mfa_factors(user_id,factor_type,status) values(%s,'totp','verified')",
               (uid(1),))
    first = str(db.execute("select id from admin_access.memberships").fetchone()[0])
    require(db.execute("select count(*) from admin_access.people").fetchone()[0] == 1, "Implicit account")
    for role in ("anon", "authenticated", "admin_test", "oruvi_admin_auth"):
        require(not db.execute("select has_table_privilege(%s,'admin_access.resources','SELECT')",
                               (role,)).fetchone()[0], "Raw table exposed")
    for statement in ("select * from admin_access.resources", "select id from auth.users",
                      "select id from auth.mfa_factors", "select admin_access.eligible(null,false)",
                      "select admin_access.bootstrap(null,null,null)",
                      "select transfer_cents from admin_access.resources",
                      "select * from admin_access.people",
                      "select * from admin_access.audit",
                      "update admin_access.resources set tracking='reviewed',city='other'",
                      "delete from admin_access.resources", "insert into admin_access.resources default values",
                      "delete from admin_access.memberships", "set local role oruvi_access_projection"):
        try:
            with psycopg.connect(url, sslmode="disable") as app:
                app.execute("set local role oruvi_admin_auth")
                app.execute(statement)
        except psycopg.errors.InsufficientPrivilege:
            continue
        raise AssertionError("Unexpected raw SQL privilege")

    for i, org, city, owner, assigned, commission in [
        (101, 201, "Canoas", 3, 12, 3), (102, 201, "Canoas", 20, 3, 20),
        (103, 201, "Canoas", 20, None, 20), (104, 201, "Porto Alegre", 3, 12, 12),
        (105, 202, "Canoas", 3, None, 3), (106, 202, "Pelotas", 3, None, 3)
    ]:
        db.execute("""insert into admin_access.resources values
                    (%s,%s,%s,%s,%s,%s,'pending','Sintético',12500,'Pago',%s,500,2100)""",
                   (uid(i),uid(org),city,f"Prova {i}",uid(owner),uid(assigned) if assigned else None,uid(commission)))
    require(not read(None) and not read(8), "Anonymous or unlinked read")
    require(not change(1, grant(8, "unknown")), "Unknown role")
    require(not change(1, {**grant(8, "operations"), "cities":[]}), "Missing scope")
    require(not change(1, grant(8, "finance"), elevated=False), "Read proof elevated")
    for i, profile in enumerate(["administrator","sales","finance","operations","support","auditor"],2):
        require(change(1,grant(i,profile)), "Could not assign profile")
        require(not change(i,grant(8,"super_admin")), "Non-super granted access")
    for command in (grant(9,"support"), dict(kind="disable",subject=uid(9)),
                    grant(10,"administrator"),grant(11,"operations"),grant(12,"sales"),
                    grant(12,"support",cities=("Porto Alegre",),link=uid(412)),
                    grant(13,"operations"),dict(kind="suspend",subject=uid(13),link=uid(313)),
                    grant(15,"operations"),grant(15,"support",link=uid(415)),
                    grant(16,"support",org=202,cities=()),grant(17,"operations",cities=("Canoas","Porto Alegre")),
                    grant(18,"finance",cities=()),grant(19,"operations"),
                    grant(19,"support",org=202,cities=("Pelotas",),link=uid(419))):
        require(change(1, command), "Missing synthetic grant")
    require(not read(9) and not read(13), "Disabled principal or suspended grant")
    require(read(12,101) and set(read(12,104)[0])=={"id","organization","label","city","diagnosis"},
            "Mixed profile expanded sales scope")
    require(not read(12,102) and not read(12,104,"reviewed"), "Portfolio leaked")
    require(len(read(17))==4 and len(read(18))==4 and not read(18,105), "Scope mismatch")
    require(len(read(16))==2 and not read(16,101), "Organization B mismatch")
    require(read(19,101,"pending") and read(19,106) and not read(19,106,"reviewed"),
            "A role authorized an action using the scope of a different grant")
    meta = {"id","organization","city","label"}
    money = {"contractCents","payment","commissionCents"}
    for actor, columns in enumerate([money|{"transferCents","tracking","diagnosis"}, {"tracking"},
            money,money|{"transferCents"},{"tracking"},{"diagnosis"},
            money|{"transferCents","tracking","diagnosis"}],1):
        allowed = read(actor,101)
        require(len(allowed)==1 and set(allowed[0])==meta|columns, "Column contract mismatch")
        require(bool(read(actor,101,"reviewed"))==(actor in (1,2,5)), "Incorrect write permission")
        require(bool(read(actor,104,"reviewed"))==(actor==1), "City escape")
        require(bool(read(actor,105,"reviewed"))==(actor==1), "Organization escape")
        require(bool(read(actor,105))==(actor==1), "Foreign read")
    require(len(read(3))==2 and "commissionCents" not in read(3,102)[0] and not read(3,103),
            "Unauthorized commission or unassigned client")
    require(not read(1,101,"bad") and not read(1,None,"pending"), "Invalid or bulk update")
    require(read(1,101,"pending") and read(1,104,"pending") and read(1,105,"pending"), "Restore synthetic status")
    verify_actor_context(db, url, proof)
    with db.transaction():
        db.execute("set local role oruvi_admin_auth")
        db.execute("select set_config('oruvi.actor',%s,true)",(uid(1),))
        require(not db.execute("select * from admin_access.proof(%s,0,%s,null)",
                               (proof(2),uid(105))).fetchall(), "Forged identity")
    print("CT-002-007/008/009/010/012 OK, 7 profiles, direct projections, RLS scopes and columns")

    def remove(i,link):
        return dict(kind="remove",subject=uid(i),link=link)

    losses = (remove(1,first),dict(kind="disable",subject=uid(1)),
              dict(kind="suspend",subject=uid(1),link=first),grant(1,"auditor",link=first))
    for command in losses:
        require(not change(1,command), "Last active administrator lost")
    # Invalidate an already assigned user outside the access catalog, as Auth can do.
    for absent in (21, 22):
        require(not change(1,grant(absent,"super_admin")), "Ineligible grant accepted")
    require(not db.execute("select from admin_access.people where id in (%s,%s)",
                           (uid(21),uid(22))).fetchall(), "Rejected assignment created a person")
    require(change(1, grant(19, "super_admin", link=uid(519))), "Missing test contingency")
    before = db.execute("select count(*) from admin_access.audit").fetchone()
    db.execute("delete from auth.users where id=%s", (uid(19),))
    for command in losses:
        require(not change(1,command), "REV-001: missing Auth identity counted as the last administrator")
    require(not read(19,101) and not change(19,grant(8,"support")), "Orphan retained access")
    identity(19)
    for invalid in ('{"oruvi_admin":false}', '{"oruvi_admin":"true"}', '{}', None):
        db.execute("update auth.users set raw_app_meta_data=%s where id=%s", (invalid,uid(19)))
        require(not change(1,losses[0]), "Invalid Auth metadata counted as contingency")
    db.execute("""update auth.users set raw_app_meta_data='{"oruvi_admin":true}' where id=%s""", (uid(19),))
    for column, value in (("deleted_at","now()"), ("banned_until","now()+interval '1 day'"),
                          ("is_anonymous","true"), ("is_sso_user","true"), ("email","''"),
                          ("email_confirmed_at","null"), ("encrypted_password","null")):
        db.execute(f"update auth.users set {column}={value} where id=%s", (uid(19),))
        require(not change(1,losses[1]), "Ineligible identity counted: " + column)
        db.execute("delete from auth.users where id=%s", (uid(19),))
        identity(19)
    db.execute("delete from auth.mfa_factors where user_id=%s", (uid(19),))
    require(not change(1,losses[2]), "Contingency without MFA")
    for factor in (("totp","unverified"), ("phone","verified")):
        db.execute("insert into auth.mfa_factors(user_id,factor_type,status) values(%s,%s,%s)",
                   (uid(19),*factor))
        require(not change(1,losses[2]), "Contingency without verified TOTP")
    db.execute("""insert into auth.mfa_factors(user_id,factor_type,status)
                  select %s,'totp','verified' from generate_series(1,2)""", (uid(19),))
    require(not change(1,losses[3]), "Ambiguous TOTP counted as contingency")
    require(before == db.execute("select count(*) from admin_access.audit").fetchone(),
            "Denied commands produced success audit")
    require(change(1,remove(19,uid(519))), "Cannot remove test contingency")
    print("TS-002-002 REV-001 OK, explicit bootstrap, missing or ineligible Auth and TOTP, rollback and isolation")
    require(change(1,grant(14,"super_admin")), "Contingency administrator missing")
    barrier = Barrier(2)
    with ThreadPoolExecutor(max_workers=2) as executor:
        attempts = [executor.submit(change,i,remove(i,link),barrier) for i,link in [(1,first),(14,uid(314))]]
        require(sorted(f.result() for f in attempts)==[False,True], "Concurrent removals")
    active = db.execute("""select person from admin_access.memberships m join admin_access.people p
                        on m.person=p.id where profile='super_admin' and p.active and m.active""").fetchall()
    require(len(active)==1, "Expected a single survivor")
    if active[0][0]==UUID(uid(14)):
        require(change(14,grant(1,"super_admin",link=first)), "Cannot restore primary")
        require(change(1,remove(14,uid(314))), "Cannot revoke contingency")
    print("CT-002-011 OK, last administrator protected against removal, suspension, demotion and concurrent writes")


def verify_audit(db):
    for i in (8, 13):
        outcomes = db.execute("select outcome from admin_auth.audit where account_id=%s", (uid(i),)).fetchall()
        require(outcomes == [("denied",)], "Unlinked or suspended account admitted")
    require(db.execute("select count(*) from admin_auth.audit where account_id=%s and outcome='logout'",
                       (uid(5),)).fetchone()[0] == 2, "Missing logout during suspension")
    rows = db.execute("""select event_at,actor,operation,resource,before_value,after_value
                         from admin_access.audit order by event_at""").fetchall()
    events = set()
    permitted = {"id", "person", "profile", "organization", "cities", "national", "active",
                 "operator", "global", "decision", "approved", "tracking"}
    for moment, actor, operation, resource, before, after in rows:
        require(moment.tzinfo and actor and resource, "Audit missing metadata")
        events.add(operation)
        for snapshot in (before, after):
            if snapshot is not None:
                require(set(snapshot) <= permitted, "Unexpected audit fields")
        if operation not in ("access.assign", "bootstrap", "proof.read"):
            require(before is not None, "Missing previous value")
        if operation != "access.remove":
            require(after is not None, "Missing final value")
    require({"bootstrap","proof.read","proof.track","access.assign","access.disable","access.enable",
             "access.remove","access.suspend","recovery.decide"} <= events, "Missing access audit")
    require(any(actor == UUID(uid(1)) and op == "proof.read" and resource == UUID(uid(106))
                and after == {"organization": uid(202), "global": True}
                for _,actor,op,resource,_,after in rows), "Global read not audited")
    require(any(actor == UUID(uid(1)) and op == "proof.track" and resource == UUID(uid(106))
                and before == {"tracking":"pending"} and after == {"tracking":"reviewed"}
                for _,actor,op,resource,before,after in rows), "Missing tracked change")
    require([after["approved"] for _,actor,op,resource,_,after in rows
             if op == "recovery.decide" and actor == UUID(uid(14)) and resource == UUID(uid(1))] == [False,True],
            "Unauthorized or missing assisted decisions")
    require(db.execute("select active and epoch=1 from admin_access.people where id=%s",
                       (uid(15),)).fetchone()[0], "Disabled generation reused")
    require(db.execute("select count(*) from admin_auth.audit where account_id=%s and outcome='logout_all'",
                       (uid(15),)).fetchone()[0] == 1, "Global logout attributed to the wrong account")
    require(db.execute("select count(*) from admin_auth.audit where account_id=%s and outcome='success'",
                       (uid(15),)).fetchone()[0] >= 3, "Authentication history lost")
    with db.transaction(force_rollback=True):
        db.execute("""do $$ begin
          insert into admin_access.audit(actor,operation,resource,event_at)
            select gen_random_uuid(),'boundary',gen_random_uuid(),statement_timestamp()-interval '4320 hours'
              + n * interval '1 millisecond' from generate_series(-1,1) n;
          perform admin_auth.purge_expired();
          if (select count(*) from admin_access.audit where operation='boundary') <> 1
          then raise exception 'Access audit retention'; end if;
        end $$;""")
    print("CT-002-007/011 OK, global read and changes audited, history preserved, 180-day boundary")
