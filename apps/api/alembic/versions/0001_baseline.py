"""Baseline: assert extensions, grant schema usage and default privileges to app roles.

Revision ID: 0001
Revises:
"""

from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Created by infra/postgres/init/01-roles.sh as superuser; these are no-ops that fail loudly if missing.
    for ext in ("timescaledb", "vector", "citext", "pgcrypto"):
        op.execute(f"CREATE EXTENSION IF NOT EXISTS {ext}")

    op.execute("GRANT USAGE ON SCHEMA public TO app_rw, worker_rw, agent_ro")
    op.execute(
        "ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_rw, worker_rw"
    )
    op.execute("ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO app_rw, worker_rw")
    # agent_ro gets SELECT per v_* view in the migrations that create them.


def downgrade() -> None:
    op.execute("ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM app_rw, worker_rw")
    op.execute("ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM app_rw, worker_rw")
    op.execute("REVOKE USAGE ON SCHEMA public FROM app_rw, worker_rw, agent_ro")
