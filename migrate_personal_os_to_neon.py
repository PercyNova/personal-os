#!/usr/bin/env python3
"""
Safely migrate Personal OS data from the local PostgreSQL database to Neon.

Default mode is DRY RUN. Use --apply only after reviewing the dry-run report.
The script never copies/replaces the users or life_dimensions seed rows.
"""

import argparse
import os
import sys
from collections import defaultdict, deque

import psycopg
from psycopg import sql
from psycopg.rows import dict_row


PROJECT_ID = "holy-dawn-39540793"
BRANCH_ID = "br-soft-king-blavb3o6"
DATABASE_NAME = "neondb"

LOCAL_OWNER_ID = "00a82f3f-b3a8-4ba8-9463-33351860e4f1"
NEON_OWNER_ID = "1c20632e-fca8-403f-9db9-42e2ec86f612"

LOCAL_TO_NEON_DIMENSIONS = {
    "0c48ac59-c187-4ddc-9b2d-3b0c737b05ee": "348ab863-8605-4205-b71e-c94efbd45112",  # Intellectual
    "51387427-9558-4127-806e-897c6a68012c": "f7fe44c4-241b-457a-b197-1f0af0f23572",  # Psychological
    "66d2e588-c298-4641-9ba0-c2836778ab45": "68b93e6f-7dc2-4e70-8f01-98aa744fa555",  # Professional
    "82668aeb-9f5c-411c-a706-fb549925a7f6": "89d8209f-450b-4d5f-876e-616b9ae99eae",  # Physical
    "885201d8-898f-4977-87a4-37655971515b": "2fe3f9dd-a9f0-4bbb-9a19-0013af53345a",  # Financial
    "8faf3503-b211-4161-bb19-30559acd7bed": "a987003e-5a15-403e-a353-1658e0f89b7d",  # Social
    "91986ecb-fd18-4be3-a546-9fa0f5bbbad6": "c15adbf9-b4e1-41e1-beb4-4620d57de1c4",  # Purpose
    "bf5c62d0-2f84-4724-a9d6-7ffef850579f": "33828222-d8f4-40ea-a703-b644e0168f3e",  # Lifestyle
}

SKIP_TABLES = {"users", "life_dimensions", "alembic_version"}
SPECIAL_TABLES = {"health_profiles", "personal_profiles", "user_settings"}
SELF_REFERENCE_COLUMNS = {
    "assessments": ["superseded_by_id"],
    "identity_attributes": ["superseded_by_id"],
}


def normalize_dsn(dsn):
    if not dsn:
        raise RuntimeError("Missing database URL.")
    return dsn.replace("postgresql+psycopg://", "postgresql://", 1)


def get_tables(conn):
    rows = conn.execute("""
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema='public' AND table_type='BASE TABLE'
        ORDER BY table_name
    """).fetchall()
    return [r["table_name"] for r in rows]


def get_columns(conn, table):
    rows = conn.execute("""
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema='public' AND table_name=%s
        ORDER BY ordinal_position
    """, (table,)).fetchall()
    return [r["column_name"] for r in rows]


def get_primary_key(conn, table):
    row = conn.execute("""
        SELECT array_agg(kcu.column_name ORDER BY kcu.ordinal_position) AS cols
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
          ON tc.constraint_name=kcu.constraint_name
         AND tc.constraint_schema=kcu.constraint_schema
        WHERE tc.table_schema='public' AND tc.table_name=%s
          AND tc.constraint_type='PRIMARY KEY'
    """, (table,)).fetchone()
    return row["cols"] if row and row["cols"] else []


def get_foreign_keys(conn, tables):
    rows = conn.execute("""
        SELECT tc.table_name, kcu.column_name, ccu.table_name AS ref_table
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
          ON tc.constraint_name=kcu.constraint_name
         AND tc.constraint_schema=kcu.constraint_schema
        JOIN information_schema.constraint_column_usage ccu
          ON ccu.constraint_name=tc.constraint_name
         AND ccu.constraint_schema=tc.constraint_schema
        WHERE tc.constraint_type='FOREIGN KEY'
          AND tc.table_schema='public'
        ORDER BY tc.table_name, kcu.ordinal_position
    """).fetchall()
    return [r for r in rows if r["table_name"] in tables and r["ref_table"] in tables]


def dependency_order(tables, foreign_keys):
    active = [t for t in tables if t not in SKIP_TABLES | SPECIAL_TABLES]
    active_set = set(active)
    deps = {t: set() for t in active}
    children = defaultdict(set)

    for fk in foreign_keys:
        child, parent = fk["table_name"], fk["ref_table"]
        if child in active_set and parent in active_set and child != parent:
            deps[child].add(parent)
            children[parent].add(child)

    queue = deque(sorted(t for t in active if not deps[t]))
    ordered = []
    while queue:
        parent = queue.popleft()
        ordered.append(parent)
        for child in sorted(children[parent]):
            deps[child].discard(parent)
            if not deps[child]:
                queue.append(child)

    if len(ordered) != len(active):
        remaining = sorted(set(active) - set(ordered))
        raise RuntimeError(
            "Foreign-key cycle detected between tables: " + ", ".join(remaining)
            + ". No data was changed."
        )
    return ordered


def remap_row(row):
    mapped = dict(row)
    for col, value in list(mapped.items()):
        if col == "user_id" and value is not None:
            if str(value) != LOCAL_OWNER_ID:
                raise RuntimeError(f"Unexpected local user_id {value}; refusing migration.")
            mapped[col] = NEON_OWNER_ID
        elif col == "dimension_id" and value is not None:
            key = str(value)
            if key not in LOCAL_TO_NEON_DIMENSIONS:
                raise RuntimeError(f"Unknown local dimension_id {value}; refusing migration.")
            mapped[col] = LOCAL_TO_NEON_DIMENSIONS[key]
    return mapped


def count_rows(conn, table):
    return conn.execute(
        sql.SQL("SELECT count(*) AS n FROM {}.{}").format(
            sql.Identifier("public"), sql.Identifier(table)
        )
    ).fetchone()["n"]


def read_local_rows(conn, table):
    return conn.execute(
        sql.SQL("SELECT * FROM {}.{} ORDER BY 1").format(
            sql.Identifier("public"), sql.Identifier(table)
        )
    ).fetchall()


def check_target_identity(neon):
    owner = neon.execute(
        "SELECT id::text AS id, email FROM public.users WHERE id=%s",
        (NEON_OWNER_ID,),
    ).fetchone()
    if not owner or owner["email"].lower() != "cwengapercymkhabela@gmail.com":
        raise RuntimeError("Neon owner identity did not match the expected deployed account.")

    dims = neon.execute(
        "SELECT id::text AS id, name FROM public.life_dimensions"
    ).fetchall()
    by_name = {r["name"]: r["id"] for r in dims}
    expected = {
        "Financial": "2fe3f9dd-a9f0-4bbb-9a19-0013af53345a",
        "Intellectual": "348ab863-8605-4205-b71e-c94efbd45112",
        "Lifestyle": "33828222-d8f4-40ea-a703-b644e0168f3e",
        "Physical": "89d8209f-450b-4d5f-876e-616b9ae99eae",
        "Professional": "68b93e6f-7dc2-4e70-8f01-98aa744fa555",
        "Psychological": "f7fe44c4-241b-457a-b197-1f0af0f23572",
        "Purpose": "c15adbf9-b4e1-41e1-beb4-4620d57de1c4",
        "Social": "a987003e-5a15-403e-a353-1658e0f89b7d",
    }
    if by_name != expected:
        raise RuntimeError("Neon life dimensions differ from the verified mapping; refusing migration.")


def merge_special_records(local, neon, apply):
    report = []

    # Health profile: fill only missing Neon values.
    lhp = local.execute(
        "SELECT height_cm, goal_weight_kg FROM public.health_profiles WHERE user_id=%s",
        (LOCAL_OWNER_ID,),
    ).fetchone()
    nhp = neon.execute(
        "SELECT id, height_cm, goal_weight_kg FROM public.health_profiles WHERE user_id=%s",
        (NEON_OWNER_ID,),
    ).fetchone()
    if lhp and nhp:
        updates = {}
        for field in ("height_cm", "goal_weight_kg"):
            if nhp[field] is None and lhp[field] is not None:
                updates[field] = lhp[field]
        report.append(("health_profiles", "fill empty fields", list(updates)))
        if apply and updates:
            neon.execute(
                "UPDATE public.health_profiles SET height_cm=COALESCE(height_cm,%s), "
                "goal_weight_kg=COALESCE(goal_weight_kg,%s), updated_at=now() WHERE user_id=%s",
                (lhp["height_cm"], lhp["goal_weight_kg"], NEON_OWNER_ID),
            )

    # Personal profile: keep Neon display name/timezone; fill blank onboarding fields.
    lp = local.execute(
        "SELECT current_identity_statement, desired_identity_statement, onboarding_step, "
        "onboarding_completed_at FROM public.personal_profiles WHERE user_id=%s",
        (LOCAL_OWNER_ID,),
    ).fetchone()
    np = neon.execute(
        "SELECT id, current_identity_statement, desired_identity_statement, onboarding_step, "
        "onboarding_completed_at FROM public.personal_profiles WHERE user_id=%s",
        (NEON_OWNER_ID,),
    ).fetchone()
    if lp and np:
        fields = []
        for field in ("current_identity_statement", "desired_identity_statement", "onboarding_completed_at"):
            if np[field] is None and lp[field] is not None:
                fields.append(field)
        if lp["onboarding_step"] and lp["onboarding_step"] > np["onboarding_step"]:
            fields.append("onboarding_step")
        report.append(("personal_profiles", "fill blank onboarding fields", fields))
        if apply:
            neon.execute("""
                UPDATE public.personal_profiles
                SET current_identity_statement=COALESCE(current_identity_statement,%s),
                    desired_identity_statement=COALESCE(desired_identity_statement,%s),
                    onboarding_completed_at=COALESCE(onboarding_completed_at,%s),
                    onboarding_step=GREATEST(onboarding_step,%s),
                    updated_at=now()
                WHERE user_id=%s
            """, (
                lp["current_identity_statement"], lp["desired_identity_statement"],
                lp["onboarding_completed_at"], lp["onboarding_step"], NEON_OWNER_ID
            ))

    # Settings: preserve Neon AI mode/model/theme/analysis permission; migrate journal AI
    # preference and union hidden pages. Other Neon settings remain unchanged.
    ls = local.execute(
        "SELECT allow_journal_ai, hidden_pages FROM public.user_settings WHERE user_id=%s",
        (LOCAL_OWNER_ID,),
    ).fetchone()
    ns = neon.execute(
        "SELECT allow_journal_ai, hidden_pages FROM public.user_settings WHERE user_id=%s",
        (NEON_OWNER_ID,),
    ).fetchone()
    if ls and ns:
        local_hidden = ls["hidden_pages"] or []
        neon_hidden = ns["hidden_pages"] or []
        merged_hidden = list(dict.fromkeys(list(neon_hidden) + list(local_hidden)))
        report.append(("user_settings", "migrate journal AI + union hidden pages",
                       {"allow_journal_ai": ls["allow_journal_ai"], "hidden_pages": merged_hidden}))
        if apply:
            neon.execute(
                "UPDATE public.user_settings SET allow_journal_ai=%s, hidden_pages=%s::json, "
                "updated_at=now() WHERE user_id=%s",
                (ls["allow_journal_ai"], psycopg.types.json.Json(merged_hidden), NEON_OWNER_ID),
            )
    return report


def migrate(args):
    local_dsn = normalize_dsn(os.getenv("LOCAL_DATABASE_URL") or os.getenv("DATABASE_URL"))
    neon_dsn = normalize_dsn(os.getenv("NEON_DATABASE_URL"))

    with psycopg.connect(local_dsn, row_factory=dict_row) as local, \
         psycopg.connect(neon_dsn, row_factory=dict_row) as neon:
        local.execute("SET TRANSACTION READ ONLY")
        local_tables = set(get_tables(local))
        neon_tables = set(get_tables(neon))
        if local_tables != neon_tables:
            raise RuntimeError(
                "Local and Neon table lists differ. "
                f"Only local: {sorted(local_tables-neon_tables)}; "
                f"only Neon: {sorted(neon_tables-local_tables)}"
            )

        local_version = local.execute("SELECT version_num FROM public.alembic_version").fetchone()["version_num"]
        neon_version = neon.execute("SELECT version_num FROM public.alembic_version").fetchone()["version_num"]
        if local_version != neon_version:
            raise RuntimeError(f"Migration versions differ: local={local_version}, Neon={neon_version}")

        check_target_identity(neon)
        fk = get_foreign_keys(local, local_tables)
        order = dependency_order(sorted(local_tables), fk)

        print(f"Mode: {'APPLY' if args.apply else 'DRY RUN'}")
        print(f"Alembic version: {local_version}")
        print(f"Target: Neon development branch {BRANCH_ID}")
        print("Owner and dimension mapping: verified")
        print("\nTable counts (local -> Neon before migration):")

        counts = {}
        for table in sorted(local_tables - SKIP_TABLES - SPECIAL_TABLES):
            ln, nn = count_rows(local, table), count_rows(neon, table)
            counts[table] = ln
            print(f"  {table}: {ln} -> {nn}")

        print("\nSpecial-record merge preview:")
        special_report = merge_special_records(local, neon, False)
        for item in special_report:
            print(" ", item)

        if not args.apply:
            print("\nDRY RUN ONLY. No rows were changed.")
            print("Review this report, then rerun with --apply to perform the migration.")
            return

        # All writes are one transaction. Any unexpected conflict/FK error rolls it all back.
        with neon.transaction():
            inserted = defaultdict(int)
            skipped_same_pk = defaultdict(int)
            deferred_updates = []

            for table in order:
                pk = get_primary_key(local, table)
                if not pk:
                    raise RuntimeError(f"Table {table} has no primary key; refusing to copy it.")
                columns = get_columns(local, table)
                rows = read_local_rows(local, table)

                for source_row in rows:
                    row = remap_row(source_row)
                    for col in SELF_REFERENCE_COLUMNS.get(table, []):
                        if row.get(col) is not None:
                            deferred_updates.append((table, col, row["id"], row[col]))
                            row[col] = None

                    values = [psycopg.types.json.Json(row[c]) if f"{table}.{c}" in {"ai_interactions.context_reference", "audit_events.payload", "coaching_recommendations.evidence_refs", "habits.days_of_week", "journal_entries.prompt_responses", "reviews.findings"} and row[c] is not None else row[c] for c in columns]
                    stmt = sql.SQL("INSERT INTO public.{} ({}) VALUES ({}) ON CONFLICT DO NOTHING").format(
                        sql.Identifier(table),
                        sql.SQL(",").join(map(sql.Identifier, columns)),
                        sql.SQL(",").join(sql.Placeholder() for _ in columns),
                    )
                    cur = neon.execute(stmt, values)
                    if cur.rowcount == 1:
                        inserted[table] += 1
                    else:
                        where = sql.SQL(" AND ").join(
                            sql.SQL("{}=%s").format(sql.Identifier(c)) for c in pk
                        )
                        existing = neon.execute(
                            sql.SQL("SELECT 1 FROM public.{} WHERE {}").format(
                                sql.Identifier(table), where
                            ),
                            [row[c] for c in pk],
                        ).fetchone()
                        if not existing:
                            raise RuntimeError(
                                f"Unique-key conflict in {table} for row {tuple(row[c] for c in pk)}. "
                                "Migration rolled back to avoid orphaned relationships."
                            )
                        skipped_same_pk[table] += 1

            # Restore self-references after all rows exist.
            for table, col, row_id, ref_id in deferred_updates:
                neon.execute(
                    sql.SQL("UPDATE public.{} SET {}=%s WHERE id=%s").format(
                        sql.Identifier(table), sql.Identifier(col)
                    ),
                    (ref_id, row_id),
                )

            merge_special_records(local, neon, True)

        print("\nMigration committed.")
        print("Inserted rows:")
        for table in sorted(inserted):
            print(f"  {table}: {inserted[table]}")
        if skipped_same_pk:
            print("Existing same-ID rows preserved:")
            for table in sorted(skipped_same_pk):
                print(f"  {table}: {skipped_same_pk[table]}")
        print("\nPost-migration counts:")
        for table in sorted(local_tables - SKIP_TABLES):
            print(f"  {table}: Neon={count_rows(neon, table)}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true", help="Perform the migration; default is dry run.")
    args = parser.parse_args()
    try:
        migrate(args)
    except Exception as exc:
        print(f"\nSTOPPED: {exc}", file=sys.stderr)
        print("No partial data migration was committed.", file=sys.stderr)
        sys.exit(1)
