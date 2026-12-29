import enum
import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, JSON, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .database import Base


def utcnow():
    return datetime.now(timezone.utc)


def uid():
    return str(uuid.uuid4())


class Role(str, enum.Enum):
    MARKETING = "MARKETING"
    ADMISSIONS = "ADMISSIONS"


class CampaignStatus(str, enum.Enum):
    DRAFT = "DRAFT"
    RECOMMENDATIONS_READY = "RECOMMENDATIONS_READY"
    PLAN_APPROVED = "PLAN_APPROVED"
    ASSETS_DRAFTED = "ASSETS_DRAFTED"
    READY_TO_LAUNCH = "READY_TO_LAUNCH"
    LAUNCHED = "LAUNCHED"


class User(Base):
    __tablename__ = "users"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    display_name: Mapped[str] = mapped_column(String(120))
    role: Mapped[Role] = mapped_column(String(20))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    memberships = relationship("WorkspaceMembership", back_populates="user", cascade="all, delete-orphan")


class Workspace(Base):
    __tablename__ = "workspaces"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    institution_name: Mapped[str] = mapped_column(String(200))
    workspace_name: Mapped[str] = mapped_column(String(200))
    slug: Mapped[str] = mapped_column(String(200), unique=True, index=True)
    created_by: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    memberships = relationship("WorkspaceMembership", back_populates="workspace", cascade="all, delete-orphan")
    campaigns = relationship("Campaign", back_populates="workspace")


class WorkspaceMembership(Base):
    __tablename__ = "workspace_memberships"
    __table_args__ = (UniqueConstraint("workspace_id", "user_id", name="uq_workspace_membership"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    workspace_id: Mapped[str] = mapped_column(ForeignKey("workspaces.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    role: Mapped[str] = mapped_column(String(20))
    is_owner: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    workspace = relationship("Workspace", back_populates="memberships")
    user = relationship("User", back_populates="memberships")


class Campaign(Base):
    __tablename__ = "campaigns"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    workspace_id: Mapped[str] = mapped_column(ForeignKey("workspaces.id", ondelete="CASCADE"), index=True)
    created_by: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    institution: Mapped[str] = mapped_column(String(200), default="Connected University")
    event_type: Mapped[str] = mapped_column(String(80))
    program: Mapped[str] = mapped_column(String(120))
    title: Mapped[str] = mapped_column(String(160))
    event_datetime: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    timezone: Mapped[str] = mapped_column(String(80))
    audience: Mapped[str] = mapped_column(Text)
    registration_goal: Mapped[int] = mapped_column(Integer)
    paid_budget: Mapped[Numeric] = mapped_column(Numeric(12, 2))
    status: Mapped[CampaignStatus] = mapped_column(String(40), default=CampaignStatus.DRAFT.value, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    plan_approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    launched_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    revision: Mapped[int] = mapped_column(Integer, default=1)
    recommendations = relationship("CampaignRecommendation", back_populates="campaign", cascade="all, delete-orphan")
    assets = relationship("Asset", back_populates="campaign", cascade="all, delete-orphan")
    workspace = relationship("Workspace", back_populates="campaigns")


class CampaignRecommendation(Base):
    __tablename__ = "campaign_recommendations"
    __table_args__ = (UniqueConstraint("campaign_id", "channel", name="uq_campaign_channel"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    campaign_id: Mapped[str] = mapped_column(ForeignKey("campaigns.id", ondelete="CASCADE"), index=True)
    channel: Mapped[str] = mapped_column(String(80), index=True)
    audience: Mapped[str] = mapped_column(Text)
    reason: Mapped[str] = mapped_column(Text)
    cost_per_registration: Mapped[Numeric] = mapped_column(Numeric(12, 2))
    allocated_budget: Mapped[Numeric] = mapped_column(Numeric(12, 2))
    selected: Mapped[bool] = mapped_column(Boolean, default=False)
    estimated_registrations: Mapped[int] = mapped_column(Integer, default=0)
    campaign = relationship("Campaign", back_populates="recommendations")


class Asset(Base):
    __tablename__ = "assets"
    __table_args__ = (UniqueConstraint("campaign_id", "asset_type", "channel", name="uq_campaign_asset"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    campaign_id: Mapped[str] = mapped_column(ForeignKey("campaigns.id", ondelete="CASCADE"), index=True)
    recommendation_id: Mapped[str | None] = mapped_column(ForeignKey("campaign_recommendations.id"), nullable=True)
    asset_type: Mapped[str] = mapped_column(String(40))
    channel: Mapped[str | None] = mapped_column(String(80), nullable=True)
    content: Mapped[dict] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(20), default="DRAFT")
    version: Mapped[int] = mapped_column(Integer, default=1)
    approved_version: Mapped[int | None] = mapped_column(Integer, nullable=True)
    approved_by: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    campaign = relationship("Campaign", back_populates="assets")


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    workspace_id: Mapped[str] = mapped_column(ForeignKey("workspaces.id", ondelete="CASCADE"), index=True)
    campaign_id: Mapped[str] = mapped_column(ForeignKey("campaigns.id", ondelete="CASCADE"), index=True)
    asset_id: Mapped[str | None] = mapped_column(ForeignKey("assets.id"), nullable=True)
    asset_reference: Mapped[str | None] = mapped_column(String(36), nullable=True)
    actor_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    actor_email: Mapped[str] = mapped_column(String(255))
    actor_role: Mapped[str] = mapped_column(String(20))
    action: Mapped[str] = mapped_column(String(80), index=True)
    details: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class LaunchRecord(Base):
    __tablename__ = "launch_records"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    workspace_id: Mapped[str] = mapped_column(ForeignKey("workspaces.id", ondelete="CASCADE"), index=True)
    campaign_id: Mapped[str] = mapped_column(ForeignKey("campaigns.id", ondelete="CASCADE"), unique=True)
    launched_by: Mapped[str] = mapped_column(ForeignKey("users.id"))
    launched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    channel_snapshot: Mapped[list] = mapped_column(JSON)
    asset_version_snapshot: Mapped[dict] = mapped_column(JSON)
    total_budget: Mapped[Numeric] = mapped_column(Numeric(12, 2))
    estimated_registrations: Mapped[int] = mapped_column(Integer)
    idempotency_key: Mapped[str] = mapped_column(String(200), unique=True)
