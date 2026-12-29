"""Add workspace and membership isolation

Revision ID: 20261229_0002
Revises: 20261229_0001
"""
import uuid
from datetime import datetime, timezone
from alembic import op
import sqlalchemy as sa

revision = "20261229_0002"
down_revision = "20261229_0001"
branch_labels = None
depends_on = None


def _columns(table_name):
    inspector = sa.inspect(op.get_bind())
    return {column["name"] for column in inspector.get_columns(table_name)}


def _table_exists(table_name):
    return table_name in set(sa.inspect(op.get_bind()).get_table_names())


def upgrade():
    bind = op.get_bind()
    now = datetime.now(timezone.utc)
    if not _table_exists("workspaces"):
        op.create_table(
            "workspaces",
            sa.Column("id", sa.String(36), primary_key=True),
            sa.Column("institution_name", sa.String(200), nullable=False),
            sa.Column("workspace_name", sa.String(200), nullable=False),
            sa.Column("slug", sa.String(200), nullable=False),
            sa.Column("created_by", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.UniqueConstraint("slug", name="uq_workspace_slug"),
        )
        op.create_index("ix_workspaces_slug", "workspaces", ["slug"], unique=True)
        op.create_index("ix_workspaces_created_by", "workspaces", ["created_by"])

    if not _table_exists("workspace_memberships"):
        op.create_table(
            "workspace_memberships",
            sa.Column("id", sa.String(36), primary_key=True),
            sa.Column("workspace_id", sa.String(36), sa.ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False),
            sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("role", sa.String(20), nullable=False),
            sa.Column("is_owner", sa.Boolean(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.UniqueConstraint("workspace_id", "user_id", name="uq_workspace_membership"),
        )
        op.create_index("ix_workspace_memberships_workspace_id", "workspace_memberships", ["workspace_id"])
        op.create_index("ix_workspace_memberships_user_id", "workspace_memberships", ["user_id"])

    users = sa.table("users", sa.column("id"), sa.column("email"))
    marketing = bind.execute(sa.select(users.c.id).where(users.c.email == "marketing@example.edu").limit(1)).scalar()
    if not marketing:
        marketing = bind.execute(sa.select(users.c.id).limit(1)).scalar()
    workspaces = sa.table(
        "workspaces",
        sa.column("id"), sa.column("institution_name"), sa.column("workspace_name"),
        sa.column("slug"), sa.column("created_by"), sa.column("created_at"), sa.column("updated_at"),
    )
    existing = bind.execute(sa.select(workspaces.c.id).where(workspaces.c.slug == "connected-university").limit(1)).scalar()
    workspace_id = existing or (str(uuid.uuid4()) if marketing else None)
    if not existing and marketing:
        bind.execute(workspaces.insert().values(
            id=workspace_id,
            institution_name="Connected University",
            workspace_name="Connected University",
            slug="connected-university",
            created_by=marketing,
            created_at=now,
            updated_at=now,
        ))

    memberships = sa.table(
        "workspace_memberships",
        sa.column("id"), sa.column("workspace_id"), sa.column("user_id"),
        sa.column("role"), sa.column("is_owner"),
        sa.column("created_at"), sa.column("updated_at"),
    )
    for email, role in (("marketing@example.edu", "MARKETING"), ("admissions@example.edu", "ADMISSIONS")):
        user_id = bind.execute(sa.select(users.c.id).where(users.c.email == email).limit(1)).scalar()
        if user_id:
            exists = bind.execute(sa.select(memberships.c.id).where(
                memberships.c.workspace_id == workspace_id,
                memberships.c.user_id == user_id,
            ).limit(1)).scalar()
            if not exists:
                bind.execute(memberships.insert().values(
                    id=str(uuid.uuid4()), workspace_id=workspace_id, user_id=user_id,
                    role=role, is_owner=email == "marketing@example.edu",
                    created_at=now, updated_at=now,
                ))

    for table_name in ("campaigns", "audit_logs", "launch_records"):
        if table_name in set(sa.inspect(bind).get_table_names()) and "workspace_id" not in _columns(table_name):
            with op.batch_alter_table(table_name) as batch_op:
                batch_op.add_column(sa.Column("workspace_id", sa.String(36), nullable=True))
                if table_name == "campaigns":
                    batch_op.create_foreign_key("fk_campaigns_workspace", "workspaces", ["workspace_id"], ["id"])
                    batch_op.create_index("ix_campaigns_workspace_id", ["workspace_id"])
                elif table_name == "audit_logs":
                    batch_op.create_foreign_key("fk_audit_workspace", "workspaces", ["workspace_id"], ["id"])
                    batch_op.create_index("ix_audit_logs_workspace_id", ["workspace_id"])
                else:
                    batch_op.create_foreign_key("fk_launch_workspace", "workspaces", ["workspace_id"], ["id"])
                    batch_op.create_index("ix_launch_records_workspace_id", ["workspace_id"])

    for table_name in ("campaigns", "audit_logs", "launch_records"):
        if table_name in set(sa.inspect(bind).get_table_names()) and workspace_id:
            bind.execute(sa.text(f"UPDATE {table_name} SET workspace_id = :workspace_id WHERE workspace_id IS NULL"),
                         {"workspace_id": workspace_id})
        elif table_name in set(sa.inspect(bind).get_table_names()):
            if bind.execute(sa.text(f"SELECT 1 FROM {table_name} LIMIT 1")).first():
                raise RuntimeError("Cannot assign existing records to a workspace without an owner")


def downgrade():
    for table_name in ("launch_records", "audit_logs", "campaigns"):
        if table_name in set(sa.inspect(op.get_bind()).get_table_names()) and "workspace_id" in _columns(table_name):
            with op.batch_alter_table(table_name) as batch_op:
                batch_op.drop_column("workspace_id")
