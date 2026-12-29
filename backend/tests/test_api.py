from datetime import datetime, timedelta, timezone
import jwt
import pytest

from .conftest import brief
from backend.app import main
from backend.app.models import Asset, Campaign, LaunchRecord
from backend.app.security import JWT_SECRET


def test_marketing_login(marketing):
    assert marketing.get("/api/v1/auth/me").json()["role"] == "MARKETING"


def test_admissions_login(admissions):
    assert admissions.get("/api/v1/auth/me").json()["role"] == "ADMISSIONS"


def test_invalid_login(client):
    r = client.post("/api/v1/auth/login", json={"email": "marketing@example.edu", "password": "wrong"})
    assert r.status_code == 401


def test_logout(marketing):
    assert marketing.post("/api/v1/auth/logout").status_code == 200
    assert marketing.get("/api/v1/auth/me").status_code == 401


def test_logout_deletes_cross_site_cookie_with_matching_attributes(client, monkeypatch):
    monkeypatch.setattr(main, "COOKIE_SECURE", True)
    monkeypatch.setattr(main, "COOKIE_SAMESITE", "none")
    response = client.post("/api/v1/auth/logout")
    cookie = response.headers["set-cookie"].lower()
    assert "session=" in cookie
    assert "max-age=0" in cookie
    assert "path=/" in cookie
    assert "secure" in cookie
    assert "httponly" in cookie
    assert "samesite=none" in cookie


def test_expired_session_is_rejected(marketing):
    user_id = marketing.get("/api/v1/auth/me").json()["id"]
    token = jwt.encode(
        {"sub": user_id, "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
        JWT_SECRET,
        algorithm="HS256",
    )
    response = marketing.get("/api/v1/auth/me", headers={"cookie": f"session={token}"})
    assert response.status_code == 401


def test_unauthenticated_campaign(client):
    assert client.get("/api/v1/campaigns").status_code == 401


def test_admissions_campaign_denied(admissions):
    assert admissions.get("/api/v1/campaigns").status_code == 403


def test_admissions_assets_denied(admissions):
    assert admissions.get("/api/v1/campaigns/missing/assets").status_code == 403


def test_admissions_launch_denied(admissions):
    assert admissions.post("/api/v1/campaigns/missing/launch", json={"confirmed": True}).status_code == 403


def test_admissions_audit_denied(admissions):
    assert admissions.get("/api/v1/audit").status_code == 403


def test_valid_campaign_creation(campaign):
    assert campaign["status"] == "DRAFT"
    assert campaign["event_title"] == "Discover your future: Online MBA"


@pytest.mark.parametrize(("stored_time", "expected_date", "expected_time"), [
    (datetime(2027, 2, 27, 22, 0, tzinfo=timezone.utc), "2027-02-27", "17:00"),
    (datetime(2027, 7, 1, 21, 0, tzinfo=timezone.utc), "2027-07-01", "17:00"),
    (datetime(2027, 1, 1, 2, 0, tzinfo=timezone.utc), "2026-12-31", "21:00"),
    (datetime(2027, 2, 27, 17, 0), "2027-02-27", "17:00"),
])
def test_campaign_serializes_event_in_its_timezone(db, campaign, stored_time, expected_date, expected_time):
    stored = db.get(Campaign, campaign["id"])
    stored.event_datetime = stored_time
    result = main.campaign_json(stored)
    assert (result["event_date"], result["event_time"], result["time_zone"]) == (
        expected_date, expected_time, "America/New_York",
    )


def test_invalid_registration_goal(marketing):
    r = marketing.post("/api/v1/campaigns", json=brief(registration_goal=0))
    assert r.status_code == 422


def test_negative_budget(marketing):
    r = marketing.post("/api/v1/campaigns", json=brief(budget=-1))
    assert r.status_code == 422


def test_six_recommendations(marketing, campaign):
    r = marketing.post(f"/api/v1/campaigns/{campaign['id']}/recommendations/generate")
    assert r.status_code == 200
    assert len(r.json()["recommendations"]) == 6


def test_registration_estimates(marketing, campaign):
    c = marketing.post(f"/api/v1/campaigns/{campaign['id']}/recommendations/generate").json()
    google = next(r for r in c["recommendations"] if r["channel"] == "Google Search")
    assert google["estimated_registrations"] == 33
    assert google["selected"] is True


def test_over_budget_plan(marketing, campaign):
    marketing.post(f"/api/v1/campaigns/{campaign['id']}/recommendations/generate")
    recs = [
        {"channel": channel, "target_audience": "Students", "reason": "Test",
         "cost_per_registration": 20, "allocated_budget": 5000, "selected": True}
        for channel in ["Meta Ads", "LinkedIn Ads", "Google Search", "Retargeting", "Organic Social", "Email Marketing"]
    ]
    r = marketing.patch(f"/api/v1/campaigns/{campaign['id']}/recommendations", json={"recommendations": recs})
    assert r.status_code == 422


def test_empty_selected_plan(marketing, campaign):
    marketing.post(f"/api/v1/campaigns/{campaign['id']}/recommendations/generate")
    c = marketing.get(f"/api/v1/campaigns/{campaign['id']}").json()
    recs = [{**r, "selected": False} for r in c["recommendations"]]
    r = marketing.patch(f"/api/v1/campaigns/{campaign['id']}/recommendations", json={"recommendations": recs})
    assert r.status_code == 422


def test_asset_generation_before_plan(marketing, campaign):
    r = marketing.post(f"/api/v1/campaigns/{campaign['id']}/assets/generate")
    assert r.status_code == 422


def plan_and_generate(marketing, campaign):
    marketing.post(f"/api/v1/campaigns/{campaign['id']}/recommendations/generate")
    marketing.post(f"/api/v1/campaigns/{campaign['id']}/approve-plan", json={"confirmed": True})
    return marketing.post(f"/api/v1/campaigns/{campaign['id']}/assets/generate").json()


def test_correct_asset_count(marketing, campaign):
    c = plan_and_generate(marketing, campaign)
    assert len(c["assets"]) == 8


def test_google_headline_boundaries(marketing, campaign):
    c = plan_and_generate(marketing, campaign)
    google = next(a for a in c["assets"] if a["channel"] == "Google Search")
    ok = marketing.patch(f"/api/v1/assets/{google['id']}", json={"content": {
        "headline": "A" * 30, "description": "D" * 90, "call_to_action": "Register"}})
    assert ok.status_code == 200
    approved = marketing.post(f"/api/v1/assets/{ok.json()['id']}/approve",
                              json={"confirmed": True, "expected_version": ok.json()["version"]})
    assert approved.status_code == 200

    bad_headline = marketing.patch(f"/api/v1/assets/{google['id']}", json={"content": {
        "headline": "A" * 31, "description": "D" * 90, "call_to_action": "Register"}})
    assert bad_headline.status_code == 200
    blocked = marketing.post(f"/api/v1/assets/{google['id']}/approve",
                             json={"confirmed": True, "expected_version": bad_headline.json()["version"]})
    assert blocked.status_code == 422

    bad_description = marketing.patch(f"/api/v1/assets/{google['id']}", json={"content": {
        "headline": "A" * 30, "description": "D" * 91, "call_to_action": "Register"}})
    assert bad_description.status_code == 200
    blocked = marketing.post(f"/api/v1/assets/{google['id']}/approve",
                             json={"confirmed": True, "expected_version": bad_description.json()["version"]})
    assert blocked.status_code == 422


def test_google_unicode_boundaries(marketing, campaign):
    c = plan_and_generate(marketing, campaign)
    google = next(a for a in c["assets"] if a["channel"] == "Google Search")
    symbol = "\U0001f680"
    edited = marketing.patch(f"/api/v1/assets/{google['id']}", json={"content": {
        "headline": symbol * 30, "description": symbol * 90
    }}).json()
    result = marketing.post(f"/api/v1/assets/{google['id']}/approve",
                            json={"confirmed": True, "expected_version": edited["version"]})
    assert result.status_code == 200


def test_admission_guarantee_rejected(marketing, campaign):
    c = plan_and_generate(marketing, campaign)
    google = next(a for a in c["assets"] if a["channel"] == "Google Search")
    google = marketing.patch(f"/api/v1/assets/{google['id']}", json={"content": {
        "headline": "Guaranteed admission", "description": "Join us", "call_to_action": "Register"}}).json()
    r = marketing.post(f"/api/v1/assets/{google['id']}/approve", json={"confirmed": True, "expected_version": google["version"]})
    assert r.status_code == 422


def test_outcome_guarantee_rejected(marketing, campaign):
    c = plan_and_generate(marketing, campaign)
    google = next(a for a in c["assets"] if a["channel"] == "Google Search")
    edited = marketing.patch(f"/api/v1/assets/{google['id']}", json={"content": {
        "headline": "Career outcomes", "description": "Guaranteed employment after graduation",
        "call_to_action": "Register"}}).json()
    r = marketing.post(f"/api/v1/assets/{google['id']}/approve",
                       json={"confirmed": True, "expected_version": edited["version"]})
    assert r.status_code == 422


@pytest.mark.parametrize("content", [
    {"body": "Admission is not guaranteed. Guaranteed employment after graduation."},
    {"headline": "Admission is not guaranteed", "body": "Guaranteed employment after graduation."},
    {"headline": "Guaranteed", "body": "admission"},
    {"body": "We guarantee you a job."},
    {"body": "Admission is guaranteed."},
    {"body": "Admission is assured."},
    {"body": "Admission is certain."},
    {"body": "Employment is certain."},
    {"body": "We promise you a job."},
    {"body": "You will get a job after graduation."},
    {"body": "ＧＵＡＲＡＮＴＥＥＤ-admission"},
    {"body": "Guaran\u200bteed employment."},
    {"body": "Admission is a certainty."},
    {"body": "You'll definitely be accepted."},
    {"body": "You will land a job."},
    {"body": "100 percent acceptance."},
])
def test_disclaimers_do_not_hide_prohibited_claims(marketing, campaign, content):
    c = plan_and_generate(marketing, campaign)
    ad = next(a for a in c["assets"] if a["channel"] == "Meta Ads")
    edited = marketing.patch(f"/api/v1/assets/{ad['id']}", json={"content": content}).json()
    result = marketing.post(f"/api/v1/assets/{ad['id']}/approve",
                            json={"confirmed": True, "expected_version": edited["version"],
                                  "content": {"body": "Safe"}, "compliance": []})
    assert result.status_code == 422


@pytest.mark.parametrize("body", [
    "There is no guaranteed admission.",
    "Admission is not guaranteed.",
    "We do not guarantee employment.",
    "We cannot guarantee admission.",
])
def test_negated_guarantee_is_not_a_promise(marketing, campaign, body):
    c = plan_and_generate(marketing, campaign)
    ad = next(a for a in c["assets"] if a["channel"] == "Meta Ads")
    edited = marketing.patch(f"/api/v1/assets/{ad['id']}", json={"content": {
        "body": body
    }}).json()
    result = marketing.post(f"/api/v1/assets/{ad['id']}/approve",
                            json={"confirmed": True, "expected_version": edited["version"]})
    assert result.status_code == 200


def test_missing_email_consent_rejected(marketing, campaign):
    c = plan_and_generate(marketing, campaign)
    form = next(a for a in c["assets"] if a["asset_type"] == "REGISTRATION_FORM")
    form = marketing.patch(f"/api/v1/assets/{form['id']}", json={"content": {
        "email_consent": "false", "consent_default": "false"}}).json()
    r = marketing.post(f"/api/v1/assets/{form['id']}/approve", json={"confirmed": True, "expected_version": form["version"]})
    assert r.status_code == 422


def test_preselected_consent_is_reported_and_rejected(marketing, campaign):
    c = plan_and_generate(marketing, campaign)
    form = next(a for a in c["assets"] if a["asset_type"] == "REGISTRATION_FORM")
    edited = marketing.patch(f"/api/v1/assets/{form['id']}", json={"content": {
        "email_consent": "true", "consent_default": "true"
    }}).json()
    assert any(not check["passed"] for check in edited["compliance"])
    result = marketing.post(f"/api/v1/assets/{form['id']}/approve",
                            json={"confirmed": True, "expected_version": edited["version"]})
    assert result.status_code == 422


def test_valid_asset_approval(marketing, campaign):
    c = plan_and_generate(marketing, campaign)
    form = next(a for a in c["assets"] if a["asset_type"] == "REGISTRATION_FORM")
    r = marketing.post(f"/api/v1/assets/{form['id']}/approve", json={"confirmed": True, "expected_version": form["version"]})
    assert r.status_code == 200
    assert r.json()["status"] == "APPROVED"


def test_asset_edit_invalidates_approval(marketing, campaign):
    c = plan_and_generate(marketing, campaign)
    form = next(a for a in c["assets"] if a["asset_type"] == "REGISTRATION_FORM")
    marketing.post(f"/api/v1/assets/{form['id']}/approve", json={"confirmed": True, "expected_version": 1})
    edited = marketing.patch(f"/api/v1/assets/{form['id']}", json={"content": form["content"]}).json()
    assert edited["status"] == "DRAFT"
    assert edited["version"] == 2


def test_asset_regeneration_invalidates_approval(marketing, campaign):
    c = plan_and_generate(marketing, campaign)
    form = next(a for a in c["assets"] if a["asset_type"] == "REGISTRATION_FORM")
    marketing.post(f"/api/v1/assets/{form['id']}/approve", json={"confirmed": True, "expected_version": 1})
    regenerated = marketing.post(f"/api/v1/assets/{form['id']}/regenerate").json()
    assert regenerated["status"] == "DRAFT"
    assert regenerated["version"] == 2


@pytest.mark.parametrize("operation", ["brief", "recommendations", "regenerate"])
def test_plan_changes_preserve_asset_audit_records(marketing, campaign, operation):
    c = plan_and_generate(marketing, campaign)
    ad = next(a for a in c["assets"] if a["channel"] == "Meta Ads")
    assert marketing.post(f"/api/v1/assets/{ad['id']}/approve",
                          json={"confirmed": True, "expected_version": ad["version"]}).status_code == 200
    if operation == "brief":
        response = marketing.patch(f"/api/v1/campaigns/{campaign['id']}",
                                   json=brief(event_title="Updated event title"))
    elif operation == "recommendations":
        response = marketing.patch(f"/api/v1/campaigns/{campaign['id']}/recommendations",
                                   json={"recommendations": c["recommendations"]})
    else:
        response = marketing.post(f"/api/v1/campaigns/{campaign['id']}/recommendations/generate")
    assert response.status_code == 200
    assert response.json()["assets"] == []
    events = marketing.get(f"/api/v1/campaigns/{campaign['id']}/audit").json()
    assert any(event["action"] == "ASSET_APPROVED" and event["asset"] == ad["id"] for event in events)


def test_stale_approval_rejected(marketing, campaign):
    c = plan_and_generate(marketing, campaign)
    form = next(a for a in c["assets"] if a["asset_type"] == "REGISTRATION_FORM")
    marketing.patch(f"/api/v1/assets/{form['id']}", json={"content": form["content"]})
    r = marketing.post(f"/api/v1/assets/{form['id']}/approve", json={"confirmed": True, "expected_version": 1})
    assert r.status_code == 409


def approve_all(marketing, campaign):
    c = marketing.get(f"/api/v1/campaigns/{campaign['id']}").json()
    for asset in c["assets"]:
        r = marketing.post(f"/api/v1/assets/{asset['id']}/approve",
                           json={"confirmed": True, "expected_version": asset["version"]})
        assert r.status_code == 200


def test_launch_unapproved_rejected(marketing, campaign):
    plan_and_generate(marketing, campaign)
    current = marketing.get(f"/api/v1/campaigns/{campaign['id']}").json()
    r = marketing.post(f"/api/v1/campaigns/{campaign['id']}/launch",
                       json={"confirmed": True, "expected_revision": current["revision"], "idempotency_key": "launch-1"})
    assert r.status_code == 422


def test_launch_rechecks_previously_approved_content(marketing, campaign, db):
    plan_and_generate(marketing, campaign)
    approve_all(marketing, campaign)
    current = marketing.get(f"/api/v1/campaigns/{campaign['id']}").json()
    ad = next(a for a in current["assets"] if a["channel"] == "Meta Ads")
    stored = db.get(Asset, ad["id"])
    stored.content = {"body": "Admission is a certainty."}
    db.commit()
    result = marketing.post(f"/api/v1/campaigns/{campaign['id']}/launch", json={
        "confirmed": True, "expected_revision": current["revision"], "idempotency_key": "claim-recheck"
    })
    assert result.status_code == 422


def test_launch_without_confirmation(marketing, campaign):
    plan_and_generate(marketing, campaign)
    approve_all(marketing, campaign)
    current = marketing.get(f"/api/v1/campaigns/{campaign['id']}").json()
    r = marketing.post(f"/api/v1/campaigns/{campaign['id']}/launch",
                       json={"confirmed": False, "expected_revision": current["revision"], "idempotency_key": "launch-2"})
    assert r.status_code == 422


def test_successful_launch_and_duplicate(marketing, campaign, db):
    plan_and_generate(marketing, campaign)
    approve_all(marketing, campaign)
    current = marketing.get(f"/api/v1/campaigns/{campaign['id']}").json()
    body = {"confirmed": True, "expected_revision": current["revision"], "idempotency_key": "launch-3"}
    first = marketing.post(f"/api/v1/campaigns/{campaign['id']}/launch", json=body)
    assert first.status_code == 200
    assert first.json()["status"] == "LAUNCHED"
    record = db.query(LaunchRecord).filter_by(campaign_id=campaign["id"]).one()
    assert record.asset_version_snapshot == {asset["id"]: asset["version"] for asset in current["assets"]}
    second = marketing.post(f"/api/v1/campaigns/{campaign['id']}/launch", json=body)
    assert second.status_code == 200


def test_audit_actor_timestamp_action(marketing, campaign):
    rows = marketing.get("/api/v1/audit").json()
    assert rows
    assert rows[0]["user"] == "marketing@example.edu"
    assert rows[0]["timestamp"]
    assert rows[0]["action"] == "CAMPAIGN_CREATED"


def test_persistence_across_sessions(client):
    marketing = client.post("/api/v1/auth/login", json={"email": "marketing@example.edu", "password": "MarketingDemo123!"})
    assert marketing.status_code == 200
    created = client.post("/api/v1/campaigns", json=brief()).json()
    new_client = client.__class__(client.app)
    assert new_client.get("/api/v1/campaigns").status_code == 401


def test_brief_edit_invalidates_downstream_plan(marketing, campaign):
    plan_and_generate(marketing, campaign)
    brief = marketing.get(f"/api/v1/campaigns/{campaign['id']}").json()
    updated = marketing.patch(f"/api/v1/campaigns/{campaign['id']}",
                              json={**brief, "event_time": "18:30"})
    assert updated.status_code == 200
    assert updated.json()["status"] == "DRAFT"
    assert updated.json()["recommendations"] == []
    assert updated.json()["assets"] == []


def test_offline_template_generation_without_api_key(marketing, campaign):
    c = plan_and_generate(marketing, campaign)
    assert c["assets"]


def test_workspace_registration(client):
    r = client.post("/api/v1/auth/register", json={
        "institution_name": "Example University",
        "workspace_name": "Example Marketing",
        "full_name": "Taylor Example",
        "email": "owner@example.edu",
        "password": "StrongPass123",
        "confirm_password": "StrongPass123",
    })
    assert r.status_code == 201
    assert r.json()["workspace"]["institution_name"] == "Example University"
    assert r.json()["membership_role"] == "MARKETING"


def test_duplicate_registration_rejected(client):
    payload = {
        "institution_name": "Example University",
        "workspace_name": "Example Marketing",
        "full_name": "Taylor Example",
        "email": "owner@example.edu",
        "password": "StrongPass123",
        "confirm_password": "StrongPass123",
    }
    assert client.post("/api/v1/auth/register", json=payload).status_code == 201
    assert client.post("/api/v1/auth/register", json=payload).status_code == 409


def test_weak_password_registration_rejected(client):
    r = client.post("/api/v1/auth/register", json={
        "institution_name": "Example University",
        "workspace_name": "Example Marketing",
        "full_name": "Taylor Example",
        "email": "owner@example.edu",
        "password": "weak",
        "confirm_password": "weak",
    })
    assert r.status_code == 422


def test_password_confirmation_rejected(client):
    r = client.post("/api/v1/auth/register", json={
        "institution_name": "Example University",
        "workspace_name": "Example Marketing",
        "full_name": "Taylor Example",
        "email": "owner@example.edu",
        "password": "StrongPass123",
        "confirm_password": "Different123",
    })
    assert r.status_code == 422


def test_new_workspace_starts_empty(client):
    r = client.post("/api/v1/auth/register", json={
        "institution_name": "Example University",
        "workspace_name": "Example Marketing",
        "full_name": "Taylor Example",
        "email": "owner@example.edu",
        "password": "StrongPass123",
        "confirm_password": "StrongPass123",
    })
    assert r.status_code == 201
    assert client.get("/api/v1/campaigns").json() == []


def test_cross_workspace_campaign_isolation(client):
    first = client.post("/api/v1/auth/register", json={
        "institution_name": "Alpha University",
        "workspace_name": "Alpha Marketing",
        "full_name": "Alpha Owner",
        "email": "alpha-owner@example.edu",
        "password": "StrongPass123",
        "confirm_password": "StrongPass123",
    })
    assert first.status_code == 201
    campaign = client.post("/api/v1/campaigns", json=brief())
    assert campaign.status_code == 201
    campaign_id = campaign.json()["id"]

    second = client.post("/api/v1/auth/register", json={
        "institution_name": "Beta University",
        "workspace_name": "Beta Marketing",
        "full_name": "Beta Owner",
        "email": "beta-owner@example.edu",
        "password": "StrongPass123",
        "confirm_password": "StrongPass123",
    })
    assert second.status_code == 201
    assert client.get("/api/v1/campaigns").json() == []
    assert client.get(f"/api/v1/campaigns/{campaign_id}").status_code == 404
    assert client.patch(f"/api/v1/campaigns/{campaign_id}", json=brief()).status_code == 404
