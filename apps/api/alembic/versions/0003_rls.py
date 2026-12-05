"""Row-level security on every user-owned table + login function. See docs/data-model.md "Row-level security".

Revision ID: 0003
Revises: 0002
"""

from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None

# NULLIF: on a pooled connection that once set app.user_id, current_setting returns '' (not NULL)
# after the transaction ends; ''::uuid would raise. NULL → no rows, no error.
CURRENT_USER = "NULLIF(current_setting('app.user_id', true), '')::uuid"

USER_TABLES = [
    "org_memberships", "consents", "devices", "calibrations", "minute_metrics", "episodes",
    "calendar_connections", "calendar_busy_blocks", "nudges", "bandit_arms", "checkins",
    "agent_conversations", "agent_messages", "tool_query_log", "agent_actions",
]  # fmt: skip


def upgrade() -> None:
    for t in USER_TABLES:
        op.execute(f"ALTER TABLE {t} ENABLE ROW LEVEL SECURITY")
        op.execute(f"ALTER TABLE {t} FORCE ROW LEVEL SECURITY")
        op.execute(f"CREATE POLICY own_rows ON {t} USING (user_id = {CURRENT_USER})")

    # users: ENABLE without FORCE, so the owner-run SECURITY DEFINER login function below can
    # find/create a user before any app.user_id exists. app_rw still only sees its own row.
    op.execute("ALTER TABLE users ENABLE ROW LEVEL SECURITY")
    op.execute(f"CREATE POLICY own_row ON users USING (id = {CURRENT_USER})")

    op.execute(
        """CREATE FUNCTION auth_upsert_user(p_provider text, p_subject text, p_email text)
           RETURNS uuid
           LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
           AS $$
             INSERT INTO users (email, auth_provider, auth_subject)
             VALUES (p_email, p_provider, p_subject)
             ON CONFLICT (auth_provider, auth_subject) DO UPDATE SET email = EXCLUDED.email
             RETURNING id
           $$"""
    )
    op.execute("REVOKE ALL ON FUNCTION auth_upsert_user(text, text, text) FROM PUBLIC")
    op.execute("GRANT EXECUTE ON FUNCTION auth_upsert_user(text, text, text) TO app_rw")


def downgrade() -> None:
    op.execute("DROP FUNCTION IF EXISTS auth_upsert_user(text, text, text)")
    op.execute("DROP POLICY IF EXISTS own_row ON users")
    op.execute("ALTER TABLE users DISABLE ROW LEVEL SECURITY")
    for t in USER_TABLES:
        op.execute(f"DROP POLICY IF EXISTS own_rows ON {t}")
        op.execute(f"ALTER TABLE {t} NO FORCE ROW LEVEL SECURITY")
        op.execute(f"ALTER TABLE {t} DISABLE ROW LEVEL SECURITY")
