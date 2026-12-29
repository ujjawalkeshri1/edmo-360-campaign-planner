"""Preserve audit asset identifiers after draft assets are discarded.

Revision ID: 20261229_0003
Revises: 20261229_0002
"""
from alembic import op
import sqlalchemy as sa

revision = "20261229_0003"
down_revision = "20261229_0002"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("audit_logs", sa.Column("asset_reference", sa.String(36), nullable=True))
    op.execute("UPDATE audit_logs SET asset_reference = asset_id WHERE asset_id IS NOT NULL")


def downgrade():
    bind = op.get_bind()
    if bind.execute(sa.text(
        "SELECT 1 FROM audit_logs WHERE asset_reference IS NOT NULL AND asset_id IS NULL LIMIT 1"
    )).first():
        raise RuntimeError("Cannot remove preserved audit references after assets have been discarded")
    op.drop_column("audit_logs", "asset_reference")
