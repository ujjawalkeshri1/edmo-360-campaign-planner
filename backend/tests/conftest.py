import os
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path
import pytest

test_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
test_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{test_db.name}"
os.environ["JWT_SECRET"] = "test-only-secret"
os.environ["CORS_ORIGINS"] = "http://localhost:5173"
os.environ["TESTING"] = "true"

from fastapi.testclient import TestClient
from sqlalchemy import event
from backend.app.database import Base, engine, SessionLocal
from backend.app.main import app
from backend.app.models import User


@event.listens_for(engine, "connect")
def enable_sqlite_foreign_keys(connection, _):
    connection.execute("PRAGMA foreign_keys=ON")


@pytest.fixture
def db():
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with TestClient(app) as c:
        yield c


@pytest.fixture
def marketing(client):
    r = client.post("/api/v1/auth/login", json={"email": "marketing@example.edu", "password": "MarketingDemo123!"})
    assert r.status_code == 200
    return client


@pytest.fixture
def admissions(client):
    r = client.post("/api/v1/auth/login", json={"email": "admissions@example.edu", "password": "AdmissionsDemo123!"})
    assert r.status_code == 200
    return client


def brief(**overrides):
    value = {
        "event_type": "Webinar",
        "program": "Online MBA",
        "event_title": "Discover your future: Online MBA",
        "event_date": (datetime.now(timezone.utc) + timedelta(days=60)).date().isoformat(),
        "event_time": "17:00",
        "time_zone": "America/New_York",
        "target_audience": "Working professionals looking to advance their careers",
        "registration_goal": 200,
        "budget": 4000,
    }
    value.update(overrides)
    return value


@pytest.fixture
def campaign(marketing):
    r = marketing.post("/api/v1/campaigns", json=brief())
    assert r.status_code == 201
    return r.json()
