import os
from pathlib import Path
import subprocess
import sys

import pytest
from sqlalchemy import create_engine

from backend.app.database import normalize_database_url


@pytest.mark.parametrize(
    ("source", "expected"),
    [
        ("postgres://user:pass@localhost/db?sslmode=require", "postgresql+psycopg://user:pass@localhost/db?sslmode=require"),
        ("postgresql://user:pass@localhost/db?sslmode=require", "postgresql+psycopg://user:pass@localhost/db?sslmode=require"),
        ("postgresql+psycopg://user:pass@localhost/db?sslmode=require", "postgresql+psycopg://user:pass@localhost/db?sslmode=require"),
        ("sqlite:///local.db", "sqlite:///local.db"),
    ],
)
def test_normalize_database_url(source, expected):
    assert normalize_database_url(source) == expected


def test_postgresql_url_uses_psycopg_and_preserves_ssl():
    url = normalize_database_url("postgresql://user:pass@localhost/db?sslmode=require")
    engine = create_engine(url)
    assert engine.dialect.driver == "psycopg"
    assert engine.url.query["sslmode"] == "require"


@pytest.mark.parametrize("existing_owner", [False, True])
def test_migration_and_startup_with_foreign_keys(tmp_path, existing_owner):
    backend_dir = Path(__file__).resolve().parents[1]
    env = os.environ.copy()
    env["PYTHONPATH"] = str(backend_dir)
    env["DATABASE_URL"] = f"sqlite:///{(tmp_path / 'deployment.db').as_posix()}"
    env["EXISTING_OWNER"] = str(existing_owner)
    script = """
import os
from sqlalchemy import event, text
from sqlalchemy.engine import Engine

@event.listens_for(Engine, "connect")
def enable_foreign_keys(connection, _):
    connection.execute("PRAGMA foreign_keys=ON")

from alembic import command
from alembic.config import Config
from app.database import engine

config = Config("alembic.ini")
command.upgrade(config, "20261229_0001")
if os.environ["EXISTING_OWNER"] == "True":
    with engine.begin() as conn:
        conn.execute(text("INSERT INTO users (id, email, password_hash, display_name, role, created_at) "
                          "VALUES ('owner', 'existing@example.edu', 'hash', 'Owner', 'MARKETING', CURRENT_TIMESTAMP)"))
        conn.execute(text("INSERT INTO workspaces (id, institution_name, workspace_name, slug, created_by, created_at, updated_at) "
                          "VALUES ('workspace', 'Institution', 'Workspace', 'connected-university', 'owner', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)"))
        conn.execute(text("INSERT INTO campaigns (id, workspace_id, created_by, institution, event_type, program, title, "
                          "event_datetime, timezone, audience, registration_goal, paid_budget, status, created_at, updated_at, revision) "
                          "VALUES ('campaign', 'workspace', 'owner', 'Institution', 'Webinar', 'Program', 'Existing campaign', "
                          "CURRENT_TIMESTAMP, 'UTC', 'Audience', 1, 100, 'DRAFT', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 1)"))
        conn.execute(text("INSERT INTO assets (id, campaign_id, asset_type, channel, content, status, version, created_at, updated_at) "
                          "VALUES ('asset', 'campaign', 'AD', 'Meta Ads', '{}', 'DRAFT', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)"))
        conn.execute(text("INSERT INTO audit_logs (id, workspace_id, campaign_id, asset_id, actor_id, actor_email, actor_role, action, details, created_at) "
                          "VALUES ('audit', 'workspace', 'campaign', 'asset', 'owner', 'existing@example.edu', 'MARKETING', 'ASSET_EDITED', 'Edited', CURRENT_TIMESTAMP)"))
command.upgrade(config, "head")
from fastapi.testclient import TestClient
from app.main import app
with TestClient(app) as client:
    assert client.get("/health").status_code == 200
    assert client.post("/api/v1/auth/login", json={
        "email": "marketing@example.edu", "password": "MarketingDemo123!"
    }).status_code == 200
with engine.connect() as conn:
    assert conn.execute(text("PRAGMA foreign_key_check")).all() == []
    assert conn.execute(text("SELECT version_num FROM alembic_version")).scalar_one() == "20261229_0003"
    if os.environ["EXISTING_OWNER"] == "True":
        assert conn.execute(text("SELECT id FROM users WHERE email = 'existing@example.edu'")).scalar_one() == "owner"
        assert conn.execute(text("SELECT workspace_id FROM campaigns WHERE id = 'campaign'")).scalar_one() == "workspace"
        assert conn.execute(text("SELECT asset_reference FROM audit_logs WHERE id = 'audit'")).scalar_one() == "asset"
if os.environ["EXISTING_OWNER"] == "True":
    with engine.begin() as conn:
        conn.execute(text("UPDATE audit_logs SET asset_id = NULL WHERE id = 'audit'"))
        conn.execute(text("DELETE FROM assets WHERE id = 'asset'"))
    try:
        command.downgrade(config, "20261229_0002")
    except RuntimeError as exc:
        assert "preserved audit references" in str(exc)
    else:
        raise AssertionError("Downgrade discarded an audit reference")
"""
    result = subprocess.run(
        [sys.executable, "-c", script], cwd=backend_dir, env=env, capture_output=True, text=True
    )
    assert result.returncode == 0, result.stdout + result.stderr
