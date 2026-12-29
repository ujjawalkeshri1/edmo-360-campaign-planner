import os
import uuid
import time as clock
from datetime import date, datetime, time, timezone
from decimal import Decimal, ROUND_FLOOR
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .database import Base, engine, get_db
from .models import Asset, AuditLog, Campaign, CampaignRecommendation, LaunchRecord, Role, User, Workspace, WorkspaceMembership, uid, utcnow
from .security import create_token, current_user, hash_password, require_marketing, verify_password
from .compliance import ComplianceService, compliance_checks
from .generators import get_generator

app = FastAPI(title="EDMO 360 Campaign Planner API", version="1.0.0")
auth_attempts: dict[str, list[float]] = {}
cors_origins = [x.strip() for x in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:3000").split(",") if x.strip()]
app.add_middleware(CORSMiddleware, allow_origins=cors_origins, allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])

COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"
COOKIE_SAMESITE = os.getenv("COOKIE_SAMESITE", "lax")
EVENT_TYPES = {"Webinar", "Open House", "Information Session", "Campus Tour", "Application Workshop", "Virtual Recruitment Event"}
CHANNELS = ["Meta Ads", "LinkedIn Ads", "Google Search", "Retargeting", "Organic Social", "Email Marketing"]
COSTS = {"Meta Ads": 20, "LinkedIn Ads": 50, "Google Search": 30, "Retargeting": 15, "Organic Social": 10, "Email Marketing": 5}


class LoginRequest(BaseModel):
    email: str
    password: str


class RegisterRequest(BaseModel):
    institution_name: str = Field(min_length=2, max_length=200)
    workspace_name: str = Field(min_length=2, max_length=200)
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=10, max_length=128)
    confirm_password: str = Field(min_length=10, max_length=128)


class BriefRequest(BaseModel):
    event_type: str
    program: str = Field(min_length=1, max_length=120)
    event_title: str = Field(min_length=4, max_length=160)
    event_date: str
    event_time: str
    time_zone: str
    target_audience: str = Field(min_length=5, max_length=1000)
    registration_goal: int = Field(gt=0, le=1_000_000)
    budget: float = Field(gt=0, le=100_000_000)


class RecommendationRequest(BaseModel):
    channel: str
    target_audience: str
    reason: str
    cost_per_registration: float
    allocated_budget: float = Field(ge=0)
    selected: bool


class RecommendationsRequest(BaseModel):
    recommendations: list[RecommendationRequest]


class ConfirmationRequest(BaseModel):
    confirmed: bool = False
    expected_version: int | None = None


class LaunchRequest(BaseModel):
    confirmed: bool = False
    expected_revision: int | None = None
    idempotency_key: str | None = None


class AssetContentRequest(BaseModel):
    content: dict[str, str]


class AssistantRequest(BaseModel):
    message: str = Field(min_length=1, max_length=5000)


@app.on_event("startup")
def startup():
    if os.getenv("ENVIRONMENT", "").lower() == "production":
        secret = os.getenv("JWT_SECRET", "")
        if len(secret) < 32:
            raise RuntimeError("JWT_SECRET must contain at least 32 characters in production")
        if "*" in cors_origins:
            raise RuntimeError("Wildcard CORS origins are not allowed")
    Base.metadata.create_all(engine)
    db = next(get_db())
    try:
        seed_users(db)
    finally:
        db.close()


def seed_users(db: Session):
    demo = [
        ("marketing@example.edu", "MarketingDemo123!", "Alex Morgan", Role.MARKETING.value),
        ("admissions@example.edu", "AdmissionsDemo123!", "Jamie Taylor", Role.ADMISSIONS.value),
    ]
    for email, password, name, role in demo:
        if not db.query(User).filter_by(email=email).first():
            db.add(User(email=email, password_hash=hash_password(password), display_name=name, role=role))
    db.flush()
    marketing_for_owner = db.query(User).filter_by(email="marketing@example.edu").first()
    default_workspace = db.query(Workspace).filter_by(slug="connected-university").first()
    if not default_workspace:
        default_workspace = Workspace(
            institution_name="Connected University",
            workspace_name="Connected University",
            slug="connected-university",
            created_by=marketing_for_owner.id,
        )
        db.add(default_workspace)
        db.flush()
    for email, _, _, role in demo:
        user = db.query(User).filter_by(email=email).first()
        if not db.query(WorkspaceMembership).filter_by(workspace_id=default_workspace.id, user_id=user.id).first():
            db.add(WorkspaceMembership(
                workspace_id=default_workspace.id,
                user_id=user.id,
                role=role,
                is_owner=email == "marketing@example.edu",
            ))
    if not db.get(User, default_workspace.created_by):
        default_workspace.created_by = marketing_for_owner.id
    db.commit()


@app.middleware("http")
async def csrf_origin_middleware(request: Request, call_next):
    if os.getenv("TESTING") != "true" and request.url.path in {"/api/v1/auth/login", "/api/v1/auth/register"} and request.method == "POST":
        client_ip = request.client.host if request.client else "unknown"
        now = clock.time()
        attempts = [timestamp for timestamp in auth_attempts.get(client_ip, []) if now - timestamp < 60]
        if len(attempts) >= 20:
            raise HTTPException(429, "Too many authentication attempts. Please try again later.")
        attempts.append(now)
        auth_attempts[client_ip] = attempts
    if request.method in {"POST", "PATCH", "PUT", "DELETE"} and request.url.path != "/health":
        origin = request.headers.get("origin")
        referer = request.headers.get("referer")
        allowed_origin = origin if origin else (referer.split("/", 3)[0] + "//" + referer.split("/")[2] if referer and "/" in referer else None)
        if origin and origin not in cors_origins:
            raise HTTPException(403, "Untrusted origin")
        if referer and referer.rstrip("/") not in [value.rstrip("/") for value in cors_origins]:
            referer_origin = referer.split("/", 3)[0] + "//" + referer.split("/")[2]
            if referer_origin not in cors_origins:
                raise HTTPException(403, "Untrusted origin")
        if "session=" in request.headers.get("cookie", "") and not allowed_origin and os.getenv("TESTING") != "true":
            raise HTTPException(403, "Origin or referer required")
    return await call_next(request)


def audit(db: Session, campaign: Campaign, user: User, action: str, details: str, asset_id: str | None = None):
    db.add(AuditLog(workspace_id=campaign.workspace_id, campaign_id=campaign.id, asset_id=asset_id, actor_id=user.id,
                    asset_reference=asset_id, actor_email=user.email, actor_role=user.role, action=action, details=details))


def discard_assets(db: Session, campaign: Campaign):
    assets = list(campaign.assets)
    if not assets:
        return
    asset_ids = [asset.id for asset in assets]
    db.query(AuditLog).filter(AuditLog.asset_id.in_(asset_ids)).update(
        {AuditLog.asset_id: None}, synchronize_session=False,
    )
    for asset in assets:
        db.delete(asset)
    db.flush()


def user_json(user: User):
    return {"id": user.id, "name": user.display_name, "email": user.email, "role": user.role}


def recommendation_json(r: CampaignRecommendation):
    return {"channel": r.channel, "target_audience": r.audience, "reason": r.reason,
            "cost_per_registration": float(r.cost_per_registration),
            "allocated_budget": float(r.allocated_budget),
            "estimated_registrations": r.estimated_registrations,
            "selected": r.selected}


def asset_json(a: Asset):
    return {"id": a.id, "campaign_id": a.campaign_id, "asset_type": a.asset_type,
            "channel": a.channel or "Website", "content": a.content,
            "status": a.status, "version": a.version, "updated_at": a.updated_at.isoformat(),
            "compliance": compliance_checks(a.asset_type, a.channel, a.content)}


def campaign_json(c: Campaign):
    local_dt = c.event_datetime
    if local_dt.tzinfo:
        iso = local_dt.isoformat()
        date_value = local_dt.date().isoformat()
        time_value = local_dt.time().strftime("%H:%M")
    else:
        iso = local_dt.isoformat()
        date_value = local_dt.date().isoformat()
        time_value = local_dt.time().strftime("%H:%M")
    return {"id": c.id, "event_type": c.event_type, "program": c.program,
            "institution_name": c.institution,
            "event_title": c.title, "event_date": date_value, "event_time": time_value,
            "time_zone": c.timezone, "target_audience": c.audience,
            "registration_goal": c.registration_goal, "budget": float(c.paid_budget),
            "revision": c.revision,
            "status": c.status, "created_at": c.created_at.isoformat(),
            "updated_at": c.updated_at.isoformat(), "launched_at": c.launched_at.isoformat() if c.launched_at else None,
            "recommendations": [recommendation_json(r) for r in sorted(c.recommendations, key=lambda x: CHANNELS.index(x.channel))],
            "assets": [asset_json(a) for a in c.assets]}


def audit_json(a: AuditLog):
    campaign = a.campaign_id
    return {"id": a.id, "timestamp": a.created_at.isoformat(), "user": a.actor_email,
            "role": a.actor_role, "action": a.action, "campaign_id": campaign,
            "workspace_id": a.workspace_id, "campaign": "", "asset": a.asset_reference or a.asset_id, "details": a.details}


def parse_brief(req: BriefRequest):
    if req.event_type not in EVENT_TYPES:
        raise HTTPException(422, "Unsupported event type")
    try:
        d = date.fromisoformat(req.event_date)
        t = time.fromisoformat(req.event_time)
        ZoneInfo(req.time_zone)
        zone = ZoneInfo(req.time_zone)
        naive = datetime.combine(d, t)
        aware = naive.replace(tzinfo=zone)
        if aware <= datetime.now(zone):
            raise HTTPException(422, "Event date and time must be in the future")
    except ValueError:
        raise HTTPException(422, "Invalid event date or time")
    except ZoneInfoNotFoundError:
        raise HTTPException(422, "Invalid timezone")
    return aware


@app.get("/health")
def health(db: Session = Depends(get_db)):
    db.execute(__import__("sqlalchemy").text("SELECT 1"))
    return {"status": "ok"}


@app.post("/api/v1/auth/login")
def login(req: LoginRequest, response: Response, db: Session = Depends(get_db)):
    user = db.query(User).filter_by(email=req.email.lower()).first()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(401, "The email or password is incorrect")
    membership = db.query(WorkspaceMembership).filter_by(user_id=user.id).order_by(
        WorkspaceMembership.created_at.asc()
    ).first()
    if not membership:
        raise HTTPException(403, "No workspace membership")
    token = create_token(user, membership.workspace_id)
    response.set_cookie("session", token, httponly=True, secure=COOKIE_SECURE,
                        samesite=COOKIE_SAMESITE, max_age=60 * int(os.getenv("JWT_EXPIRE_MINUTES", "480")), path="/")
    workspace = db.get(Workspace, membership.workspace_id)
    return {
        **user_json(user),
        "workspace": {
            "id": workspace.id,
            "institution_name": workspace.institution_name,
            "workspace_name": workspace.workspace_name,
            "slug": workspace.slug,
            "is_owner": membership.is_owner,
        },
        "membership_role": membership.role,
    }


@app.get("/api/v1/auth/me")
def me(db: Session = Depends(get_db), user: User = Depends(current_user)):
    membership = db.query(WorkspaceMembership).filter_by(user_id=user.id).first()
    if not membership:
        raise HTTPException(403, "No workspace membership")
    workspace_id = getattr(user, "_active_workspace_id", None) or membership.workspace_id
    membership = db.query(WorkspaceMembership).filter_by(
        user_id=user.id,
        workspace_id=workspace_id,
    ).first()
    if not membership:
        raise HTTPException(403, "Workspace membership required")
    workspace = db.get(Workspace, membership.workspace_id)
    return {
        **user_json(user),
        "workspace": {
            "id": workspace.id,
            "institution_name": workspace.institution_name,
            "workspace_name": workspace.workspace_name,
            "slug": workspace.slug,
            "is_owner": membership.is_owner,
        },
        "membership_role": membership.role,
    }


@app.post("/api/v1/auth/logout")
def logout(response: Response):
    response.delete_cookie("session", path="/", secure=COOKIE_SECURE,
                           httponly=True, samesite=COOKIE_SAMESITE)
    return None


@app.post("/api/v1/auth/register", status_code=201)
def register(req: RegisterRequest, response: Response, db: Session = Depends(get_db)):
    email = req.email.strip().lower()
    password = req.password
    if req.confirm_password != password:
        raise HTTPException(422, "Passwords do not match")
    if len(password) < 10 or not any(c.isupper() for c in password) or not any(c.islower() for c in password) or not any(c.isdigit() for c in password):
        raise HTTPException(422, "Password must contain uppercase, lowercase and a number")
    if "@" not in email or "." not in email.rsplit("@", 1)[-1]:
        raise HTTPException(422, "Enter a valid email address")
    if db.query(User).filter_by(email=email).first():
        raise HTTPException(409, "An account with this email already exists")
    slug_base = "".join(c.lower() if c.isalnum() else "-" for c in req.workspace_name).strip("-")
    slug_base = "-".join(filter(None, slug_base.split("-")))[:180] or "workspace"
    slug = slug_base
    suffix = 2
    while db.query(Workspace).filter_by(slug=slug).first():
        slug = f"{slug_base}-{suffix}"
        suffix += 1
    try:
        user = User(email=email, password_hash=hash_password(password),
                    display_name=req.full_name.strip(), role=Role.MARKETING.value)
        db.add(user)
        db.flush()
        workspace = Workspace(
            institution_name=req.institution_name.strip(),
            workspace_name=req.workspace_name.strip(),
            slug=slug,
            created_by=user.id,
        )
        db.add(workspace)
        db.flush()
        membership = WorkspaceMembership(
            workspace_id=workspace.id,
            user_id=user.id,
            role="MARKETING",
            is_owner=True,
        )
        db.add(membership)
        db.commit()
        db.refresh(user)
        db.refresh(workspace)
    except Exception:
        db.rollback()
        raise
    token = create_token(user, workspace.id)
    response.set_cookie("session", token, httponly=True, secure=COOKIE_SECURE,
                        samesite=COOKIE_SAMESITE, max_age=60 * int(os.getenv("JWT_EXPIRE_MINUTES", "480")), path="/")
    return {
        **user_json(user),
        "workspace": {
            "id": workspace.id,
            "institution_name": workspace.institution_name,
            "workspace_name": workspace.workspace_name,
            "slug": workspace.slug,
            "is_owner": True,
        },
        "membership_role": "MARKETING",
    }


def workspace_json(workspace: Workspace, membership: WorkspaceMembership):
    return {
        "id": workspace.id,
        "institution_name": workspace.institution_name,
        "workspace_name": workspace.workspace_name,
        "slug": workspace.slug,
        "role": membership.role,
        "is_owner": membership.is_owner,
    }


@app.get("/api/v1/workspaces")
def list_workspaces(db: Session = Depends(get_db), user: User = Depends(current_user)):
    memberships = db.query(WorkspaceMembership).filter_by(user_id=user.id).all()
    return [
        workspace_json(db.get(Workspace, membership.workspace_id), membership)
        for membership in memberships
    ]


@app.get("/api/v1/workspaces/current")
def current_workspace(db: Session = Depends(get_db), user: User = Depends(current_user)):
    membership = db.query(WorkspaceMembership).filter_by(user_id=user.id).first()
    workspace_id = getattr(user, "_active_workspace_id", None)
    if workspace_id:
        membership = db.query(WorkspaceMembership).filter_by(user_id=user.id, workspace_id=workspace_id).first()
    if not membership:
        raise HTTPException(403, "Workspace membership required")
    return workspace_json(db.get(Workspace, membership.workspace_id), membership)


class WorkspaceUpdateRequest(BaseModel):
    institution_name: str | None = Field(default=None, min_length=2, max_length=200)
    workspace_name: str | None = Field(default=None, min_length=2, max_length=200)


@app.patch("/api/v1/workspaces/current")
def update_workspace(req: WorkspaceUpdateRequest, db: Session = Depends(get_db), user: User = Depends(current_user)):
    membership = db.query(WorkspaceMembership).filter_by(user_id=user.id).first()
    workspace_id = getattr(user, "_active_workspace_id", None)
    if workspace_id:
        membership = db.query(WorkspaceMembership).filter_by(user_id=user.id, workspace_id=workspace_id).first()
    if not membership or not membership.is_owner:
        raise HTTPException(403, "Only the workspace owner can update workspace settings")
    workspace = db.get(Workspace, membership.workspace_id)
    if req.institution_name is not None:
        workspace.institution_name = req.institution_name.strip()
    if req.workspace_name is not None:
        workspace.workspace_name = req.workspace_name.strip()
        slug_base = "".join(c.lower() if c.isalnum() else "-" for c in workspace.workspace_name).strip("-")
        slug_base = "-".join(filter(None, slug_base.split("-")))[:180] or "workspace"
        candidate = slug_base
        suffix = 2
        while db.query(Workspace).filter(
            Workspace.slug == candidate,
            Workspace.id != workspace.id,
        ).first():
            candidate = f"{slug_base}-{suffix}"
            suffix += 1
        workspace.slug = candidate
    workspace.updated_at = utcnow()
    db.commit()
    db.refresh(workspace)
    return workspace_json(workspace, membership)


@app.get("/api/v1/campaigns")
def campaigns(db: Session = Depends(get_db), user: User = Depends(require_marketing)):
    workspace_id = getattr(user, "_active_workspace_id", None)
    rows = db.query(Campaign).filter(Campaign.workspace_id == workspace_id).order_by(Campaign.created_at.desc()).all()
    return [campaign_json(c) for c in rows]


@app.post("/api/v1/campaigns", status_code=201)
def create_campaign(req: BriefRequest, db: Session = Depends(get_db), user: User = Depends(require_marketing)):
    event_dt = parse_brief(req)
    workspace_id = getattr(user, "_active_workspace_id", None)
    workspace = db.get(Workspace, workspace_id)
    c = Campaign(workspace_id=workspace_id, created_by=user.id, institution=workspace.institution_name if workspace else "Connected University", event_type=req.event_type,
                 program=req.program, title=req.event_title, event_datetime=event_dt,
                 timezone=req.time_zone, audience=req.target_audience,
                 registration_goal=req.registration_goal, paid_budget=Decimal(str(req.budget)))
    db.add(c)
    db.flush()
    audit(db, c, user, "CAMPAIGN_CREATED", "Event brief saved as a draft.")
    db.commit()
    db.refresh(c)
    return campaign_json(c)


@app.get("/api/v1/campaigns/{campaign_id}")
def get_campaign(campaign_id: str, db: Session = Depends(get_db), user: User = Depends(require_marketing)):
    c = db.query(Campaign).filter(
        Campaign.id == campaign_id,
        Campaign.workspace_id == getattr(user, "_active_workspace_id", None),
    ).first()
    if not c:
        raise HTTPException(404, "Campaign not found")
    return campaign_json(c)


@app.patch("/api/v1/campaigns/{campaign_id}")
def update_campaign(campaign_id: str, req: BriefRequest, db: Session = Depends(get_db), user: User = Depends(require_marketing)):
    c = db.query(Campaign).filter(
        Campaign.id == campaign_id,
        Campaign.workspace_id == getattr(user, "_active_workspace_id", None),
    ).with_for_update().first()
    if not c:
        raise HTTPException(404, "Campaign not found")
    if c.status == "LAUNCHED":
        raise HTTPException(409, "Launched campaigns cannot be edited")
    event_dt = parse_brief(req)
    changed_plan = (
        c.event_type,
        c.program,
        c.title,
        c.event_datetime,
        c.timezone,
        c.audience,
        c.registration_goal,
        c.paid_budget,
    ) != (
        req.event_type,
        req.program,
        req.event_title,
        event_dt,
        req.time_zone,
        req.target_audience,
        req.registration_goal,
        Decimal(str(req.budget)),
    )
    c.event_type, c.program, c.title, c.event_datetime = req.event_type, req.program, req.event_title, event_dt
    c.timezone, c.audience, c.registration_goal, c.paid_budget = req.time_zone, req.target_audience, req.registration_goal, Decimal(str(req.budget))
    c.updated_at = utcnow()
    c.revision += 1
    if changed_plan:
        discard_assets(db, c)
        for r in c.recommendations:
            db.delete(r)
        c.status = "DRAFT"
        c.plan_approved_at = None
    audit(db, c, user, "BRIEF_EDITED", "Event brief updated.")
    db.commit()
    db.refresh(c)
    return campaign_json(c)


@app.post("/api/v1/campaigns/{campaign_id}/recommendations/generate")
def generate_recommendations(campaign_id: str, db: Session = Depends(get_db), user: User = Depends(require_marketing)):
    c = db.query(Campaign).filter(Campaign.id == campaign_id,
        Campaign.workspace_id == getattr(user, "_active_workspace_id", None)).with_for_update().first()
    if not c:
        raise HTTPException(404, "Campaign not found")
    if c.status == "LAUNCHED":
        raise HTTPException(409, "Launched campaigns cannot be edited")
    discard_assets(db, c)
    if c.recommendations:
        for r in c.recommendations:
            db.delete(r)
        db.flush()
    c.plan_approved_at = None
    c.revision += 1
    budget = Decimal(str(c.paid_budget))
    portions = [Decimal("0.30"), Decimal("0.20"), Decimal("0.25"), Decimal("0.10"), Decimal("0.05"), Decimal("0.10")]
    reasons = [
        "Reach high-intent prospective students with compelling visual stories.",
        "Connect with professionals ready to take the next step.",
        "Capture active searches for your program and upcoming event.",
        "Re-engage visitors who have already shown interest.",
        "Build trust through your university community and social presence.",
        "Activate your opted-in audience with a personalized invitation.",
    ]
    for i, channel in enumerate(CHANNELS):
        allocated = (budget * portions[i]).quantize(Decimal("0.01"), rounding=ROUND_FLOOR)
        cost = Decimal(str(COSTS[channel]))
        estimates = int(allocated // cost) if allocated > 0 else 0
        db.add(CampaignRecommendation(campaign_id=c.id, channel=channel,
                                      audience=c.audience, reason=reasons[i],
                                      cost_per_registration=cost, allocated_budget=allocated,
                                      selected=True, estimated_registrations=estimates))
    c.status = "RECOMMENDATIONS_READY"
    c.updated_at = utcnow()
    audit(db, c, user, "RECOMMENDATIONS_GENERATED", "Generated six context-aware channel recommendations.")
    db.commit()
    db.refresh(c)
    return campaign_json(c)


@app.patch("/api/v1/campaigns/{campaign_id}/recommendations")
def update_recommendations(campaign_id: str, req: RecommendationsRequest, db: Session = Depends(get_db),
                           user: User = Depends(require_marketing)):
    c = db.query(Campaign).filter(Campaign.id == campaign_id,
        Campaign.workspace_id == getattr(user, "_active_workspace_id", None)).with_for_update().first()
    if not c:
        raise HTTPException(404, "Campaign not found")
    if c.status == "LAUNCHED":
        raise HTTPException(409, "Launched campaigns cannot be edited")
    channels = [r.channel for r in req.recommendations]
    if len(set(channels)) != len(channels) or set(channels) != set(CHANNELS):
        raise HTTPException(422, "Provide exactly one entry for each supported channel")
    if not any(r.selected for r in req.recommendations):
        raise HTTPException(422, "At least one channel must be selected")
    total = sum(Decimal(str(r.allocated_budget)) for r in req.recommendations if r.selected)
    if total > c.paid_budget:
        raise HTTPException(422, "Selected channel budgets exceed the campaign paid budget")
    for item in req.recommendations:
        if item.channel not in CHANNELS:
            raise HTTPException(422, "Unsupported recommendation channel")
        if item.allocated_budget < 0:
            raise HTTPException(422, "Recommendation budgets cannot be negative")
        r = next((r for r in c.recommendations if r.channel == item.channel), None)
        if not r:
            r = CampaignRecommendation(campaign_id=c.id)
            db.add(r)
        r.channel = item.channel
        r.audience = item.target_audience or c.audience
        r.reason = item.reason
        r.cost_per_registration = Decimal(str(COSTS[item.channel]))
        r.allocated_budget = Decimal(str(item.allocated_budget))
        r.selected = item.selected
        r.estimated_registrations = int(r.allocated_budget // r.cost_per_registration) if item.selected else 0
    c.status = "RECOMMENDATIONS_READY"
    c.plan_approved_at = None
    c.revision += 1
    c.updated_at = utcnow()
    discard_assets(db, c)
    audit(db, c, user, "RECOMMENDATIONS_EDITED", "Channel recommendations and budgets were updated.")
    db.commit()
    db.refresh(c)
    return campaign_json(c)


@app.post("/api/v1/campaigns/{campaign_id}/approve-plan")
def approve_plan(campaign_id: str, req: ConfirmationRequest | None = None,
                 db: Session = Depends(get_db), user: User = Depends(require_marketing)):
    c = db.query(Campaign).filter(Campaign.id == campaign_id,
        Campaign.workspace_id == getattr(user, "_active_workspace_id", None)).with_for_update().first()
    if not c:
        raise HTTPException(404, "Campaign not found")
    if c.status == "LAUNCHED":
        raise HTTPException(409, "Launched campaigns cannot be edited")
    if not req or req.confirmed is not True:
        raise HTTPException(422, "Explicit plan confirmation is required")
    if not c.recommendations or not any(r.selected for r in c.recommendations):
        raise HTTPException(422, "A plan must contain at least one selected channel")
    selected_total = sum(Decimal(str(r.allocated_budget)) for r in c.recommendations if r.selected)
    if selected_total > c.paid_budget:
        raise HTTPException(422, "Selected channel budgets exceed the campaign paid budget")
    c.status = "PLAN_APPROVED"
    c.plan_approved_at = utcnow()
    c.revision += 1
    c.updated_at = utcnow()
    audit(db, c, user, "PLAN_APPROVED", "Channel plan approved explicitly.")
    db.commit()
    db.refresh(c)
    return campaign_json(c)


@app.get("/api/v1/campaigns/{campaign_id}/assets")
def get_assets(campaign_id: str, db: Session = Depends(get_db), user: User = Depends(require_marketing)):
    c = db.query(Campaign).filter(Campaign.id == campaign_id,
        Campaign.workspace_id == getattr(user, "_active_workspace_id", None)).first()
    if not c:
        raise HTTPException(404, "Campaign not found")
    return [asset_json(a) for a in c.assets]


@app.post("/api/v1/campaigns/{campaign_id}/assets/generate")
def generate_assets(campaign_id: str, db: Session = Depends(get_db), user: User = Depends(require_marketing)):
    c = db.query(Campaign).filter(Campaign.id == campaign_id,
        Campaign.workspace_id == getattr(user, "_active_workspace_id", None)).with_for_update().first()
    if not c:
        raise HTTPException(404, "Campaign not found")
    if c.status not in {"PLAN_APPROVED", "ASSETS_DRAFTED"}:
        raise HTTPException(422, "The plan must be approved before assets can be generated")
    if c.status == "LAUNCHED":
        raise HTTPException(409, "Launched campaigns cannot be edited")
    generator = get_generator()
    selected = [r for r in c.recommendations if r.selected]
    existing = {(a.asset_type, a.channel): a for a in c.assets}
    for r in selected:
        key = ("AD", r.channel)
        if key not in existing:
            db.add(Asset(campaign_id=c.id, recommendation_id=r.id, asset_type="AD", channel=r.channel,
                         content=generator.generate_ad_copy(c, r.channel), status="DRAFT", version=1))
    if ("LANDING_PAGE", "Website") not in existing:
        db.add(Asset(campaign_id=c.id, asset_type="LANDING_PAGE", channel="Website",
                     content=generator.generate_landing_page(c), status="DRAFT", version=1))
    if ("REGISTRATION_FORM", "Website") not in existing:
        db.add(Asset(campaign_id=c.id, asset_type="REGISTRATION_FORM", channel="Website",
                     content=generator.generate_registration_form(c), status="DRAFT", version=1))
    c.status = "ASSETS_DRAFTED"
    c.revision += 1
    c.updated_at = utcnow()
    audit(db, c, user, "ASSETS_GENERATED", "Generated ad, landing page, and registration assets.")
    db.commit()
    db.refresh(c)
    return campaign_json(c)


def get_asset(db: Session, asset_id: str, user: User):
    a = db.query(Asset).join(Campaign, Campaign.id == Asset.campaign_id).filter(
        Asset.id == asset_id,
        Campaign.workspace_id == getattr(user, "_active_workspace_id", None),
    ).first()
    if not a:
        raise HTTPException(404, "Asset not found")
    return a


def invalidate_asset(db: Session, asset: Asset, campaign: Campaign, user: User, action: str, details: str):
    if campaign.status == "LAUNCHED":
        raise HTTPException(409, "Launched campaigns cannot be edited")
    asset.version += 1
    asset.status = "DRAFT"
    asset.approved_version = None
    asset.approved_by = None
    asset.approved_at = None
    asset.updated_at = utcnow()
    campaign.status = "ASSETS_DRAFTED"
    campaign.revision += 1
    campaign.updated_at = utcnow()
    audit(db, campaign, user, action, details, asset.id)


@app.patch("/api/v1/assets/{asset_id}")
def edit_asset(asset_id: str, req: AssetContentRequest, db: Session = Depends(get_db),
               user: User = Depends(require_marketing)):
    a = get_asset(db, asset_id, user)
    c = db.get(Campaign, a.campaign_id)
    if not isinstance(req.content, dict) or not req.content:
        raise HTTPException(422, "Asset content is required")
    invalidate_asset(db, a, c, user, "ASSET_EDITED", "Asset content edited; approval invalidated.")
    a.content = req.content
    db.commit()
    db.refresh(a)
    return asset_json(a)


@app.post("/api/v1/assets/{asset_id}/regenerate")
def regenerate_asset(asset_id: str, db: Session = Depends(get_db), user: User = Depends(require_marketing)):
    a = get_asset(db, asset_id, user)
    c = db.get(Campaign, a.campaign_id)
    invalidate_asset(db, a, c, user, "ASSET_REGENERATED", "Asset regenerated; approval invalidated.")
    a.content = get_generator().regenerate_asset(c, a.asset_type, a.channel, a.version)
    db.commit()
    db.refresh(a)
    return asset_json(a)


@app.post("/api/v1/assets/{asset_id}/validate")
def validate_asset(asset_id: str, db: Session = Depends(get_db), user: User = Depends(require_marketing)):
    a = get_asset(db, asset_id, user)
    return asset_json(a)


@app.post("/api/v1/assets/{asset_id}/approve")
def approve_asset(asset_id: str, req: ConfirmationRequest | None = None,
                  db: Session = Depends(get_db), user: User = Depends(require_marketing)):
    a = db.query(Asset).filter(Asset.id == asset_id).with_for_update().first()
    if not a:
        raise HTTPException(404, "Asset not found")
    c = db.query(Campaign).filter(
        Campaign.id == a.campaign_id,
        Campaign.workspace_id == getattr(user, "_active_workspace_id", None),
    ).with_for_update().first()
    if not c:
        raise HTTPException(404, "Campaign not found")
    if c.status == "LAUNCHED":
        raise HTTPException(409, "Launched campaigns cannot be edited")
    if not req or req.confirmed is not True:
        raise HTTPException(422, "Explicit asset approval confirmation is required")
    if req.expected_version is None or req.expected_version != a.version:
        raise HTTPException(409, "Asset version changed; refresh and approve the current version")
    violations = ComplianceService().validate_asset(a.asset_type, a.channel, a.content)
    if violations:
        detail = violations[0]["message"]
        raise HTTPException(422, detail)
    a.status = "APPROVED"
    a.approved_version = a.version
    a.approved_by = user.id
    a.approved_at = utcnow()
    audit(db, c, user, "ASSET_APPROVED", f"Asset version {a.version} approved.", a.id)
    if c.status != "READY_TO_LAUNCH":
        readiness = readiness_for(c)
        if readiness["ready"]:
            c.status = "READY_TO_LAUNCH"
    c.updated_at = utcnow()
    db.commit()
    db.refresh(a)
    return asset_json(a)


def readiness_for(c: Campaign):
    checks = []
    plan_ok = c.status in {"PLAN_APPROVED", "ASSETS_DRAFTED", "READY_TO_LAUNCH", "LAUNCHED"} or c.plan_approved_at is not None
    checks.append({"label": "Campaign plan approved", "passed": plan_ok})
    selected = [r for r in c.recommendations if r.selected]
    checks.append({"label": "At least one selected channel", "passed": bool(selected)})
    selected_budget = sum(Decimal(str(r.allocated_budget)) for r in selected)
    checks.append({"label": "Budget is within the available amount", "passed": selected_budget <= c.paid_budget})
    for r in selected:
        ad = next((a for a in c.assets if a.asset_type == "AD" and a.channel == r.channel), None)
        passed = bool(ad and ad.status == "APPROVED" and ad.approved_version == ad.version
                      and not ComplianceService().validate_asset(ad.asset_type, ad.channel, ad.content))
        checks.append({"label": f"{r.channel} advertising asset approved", "passed": passed})
    for asset_type, label in (("LANDING_PAGE", "Landing page"), ("REGISTRATION_FORM", "Registration form")):
        rows = [a for a in c.assets if a.asset_type == asset_type]
        passed = len(rows) == 1 and rows[0].status == "APPROVED" and rows[0].approved_version == rows[0].version
        if passed:
            passed = not ComplianceService().validate_asset(rows[0].asset_type, rows[0].channel, rows[0].content)
        checks.append({"label": f"{label} approved", "passed": passed})
    checks.append({"label": "Campaign has not already launched", "passed": c.status != "LAUNCHED"})
    return {"ready": all(check["passed"] for check in checks), "checks": checks}


@app.get("/api/v1/campaigns/{campaign_id}/readiness")
def get_readiness(campaign_id: str, db: Session = Depends(get_db), user: User = Depends(require_marketing)):
    c = db.query(Campaign).filter(Campaign.id == campaign_id,
        Campaign.workspace_id == getattr(user, "_active_workspace_id", None)).first()
    if not c:
        raise HTTPException(404, "Campaign not found")
    return readiness_for(c)


@app.post("/api/v1/campaigns/{campaign_id}/launch")
def launch_campaign(campaign_id: str, req: LaunchRequest | None = None,
                    db: Session = Depends(get_db), user: User = Depends(require_marketing)):
    c = db.query(Campaign).filter(Campaign.id == campaign_id,
        Campaign.workspace_id == getattr(user, "_active_workspace_id", None)).with_for_update().first()
    if not c:
        raise HTTPException(404, "Campaign not found")
    if not req or req.confirmed is not True:
        raise HTTPException(422, "Explicit launch confirmation is required")
    if req.expected_revision is None or req.expected_revision != c.revision:
        raise HTTPException(409, "Campaign revision changed; refresh before launch")
    if not req.idempotency_key or len(req.idempotency_key) < 1:
        raise HTTPException(422, "An idempotency key is required")

    existing = db.query(LaunchRecord).filter_by(campaign_id=c.id).first()
    if existing:
        if existing.idempotency_key != req.idempotency_key:
            raise HTTPException(409, "This campaign was launched with a different idempotency key")
        return campaign_json(c)

    existing_key = db.query(LaunchRecord).filter_by(idempotency_key=req.idempotency_key).first()
    if existing_key:
        raise HTTPException(409, "Idempotency key was already used for another launch")

    readiness = readiness_for(c)
    if not readiness["ready"]:
        raise HTTPException(422, "Campaign launch readiness checks are not satisfied")

    selected = [r for r in c.recommendations if r.selected]
    total_budget = sum(Decimal(str(r.allocated_budget)) for r in selected)
    estimates = sum(int(r.allocated_budget // r.cost_per_registration) for r in selected)
    channels = [r.channel for r in selected]
    versions = {a.id: a.approved_version for a in c.assets if a.status == "APPROVED"}
    launched_at = utcnow()
    record = LaunchRecord(workspace_id=c.workspace_id, campaign_id=c.id, launched_by=user.id, launched_at=launched_at,
                          channel_snapshot=channels, asset_version_snapshot=versions,
                          total_budget=total_budget, estimated_registrations=estimates,
                          idempotency_key=req.idempotency_key)
    db.add(record)
    c.status = "LAUNCHED"
    c.launched_at = launched_at
    c.updated_at = launched_at
    audit(db, c, user, "CAMPAIGN_LAUNCHED", "Campaign launched in simulation. No real advertising spend.")
    db.commit()
    db.refresh(c)
    return campaign_json(c)


@app.get("/api/v1/audit")
def get_audit(db: Session = Depends(get_db), user: User = Depends(require_marketing)):
    rows = db.query(AuditLog).filter(
        AuditLog.workspace_id == getattr(user, "_active_workspace_id", None)
    ).order_by(AuditLog.created_at.desc()).all()
    result = []
    for a in rows:
        c = db.get(Campaign, a.campaign_id)
        item = audit_json(a)
        item["campaign"] = c.title if c else ""
        item["user"] = a.actor_email
        result.append(item)
    return result


@app.get("/api/v1/campaigns/{campaign_id}/audit")
def get_campaign_audit(campaign_id: str, db: Session = Depends(get_db), user: User = Depends(require_marketing)):
    c = db.query(Campaign).filter(Campaign.id == campaign_id,
        Campaign.workspace_id == getattr(user, "_active_workspace_id", None)).first()
    if not c:
        raise HTTPException(404, "Campaign not found")
    rows = db.query(AuditLog).filter_by(
        campaign_id=campaign_id,
        workspace_id=getattr(user, "_active_workspace_id", None),
    ).order_by(AuditLog.created_at.desc()).all()
    result = []
    for a in rows:
        item = audit_json(a)
        item["campaign"] = c.title
        result.append(item)
    return result


@app.post("/api/v1/assistant/parse-brief")
def parse_assistant(req: AssistantRequest, user: User = Depends(require_marketing)):
    message = req.message
    brief = {}
    for event_type in EVENT_TYPES:
        if event_type.lower() in message.lower():
            brief["event_type"] = event_type
            break
    import re
    goal = re.search(r"(\d+)\s*(?:registrations|students|people|attendees)", message, re.I)
    budget = re.search(r"\$(\d[\d,]*)", message)
    if goal:
        brief["registration_goal"] = int(goal.group(1))
    if budget:
        brief["budget"] = int(budget.group(1).replace(",", ""))
    missing = [field for field in ("event_type", "program", "event_title", "event_date", "event_time",
                                   "time_zone", "target_audience", "registration_goal", "budget")
               if field not in brief]
    return {"brief": brief, "missing_fields": missing}
