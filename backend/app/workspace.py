from fastapi import Depends, HTTPException
from sqlalchemy.orm import Session

from .database import get_db
from .models import Workspace, WorkspaceMembership, User
from .security import current_user


def get_current_membership(
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
) -> WorkspaceMembership:
    workspace_id = getattr(user, "_active_workspace_id", None)
    membership = None
    if workspace_id:
        membership = db.query(WorkspaceMembership).filter_by(
            workspace_id=workspace_id,
            user_id=user.id,
        ).first()
    if not membership:
        membership = db.query(WorkspaceMembership).filter_by(user_id=user.id).order_by(
            WorkspaceMembership.created_at.asc()
        ).first()
    if not membership:
        raise HTTPException(403, "Workspace membership required")
    return membership


def require_workspace_marketing(
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
    membership: WorkspaceMembership = Depends(get_current_membership),
):
    if membership.role != "MARKETING":
        raise HTTPException(403, "Campaign planning requires the Marketing role")
    workspace = db.get(Workspace, membership.workspace_id)
    if not workspace:
        raise HTTPException(404, "Workspace not found")
    user._active_workspace_id = membership.workspace_id
    return user, membership, workspace
