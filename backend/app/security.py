import hashlib
import hmac
import os
import secrets
from datetime import datetime, timedelta, timezone
from fastapi import Cookie, Depends, HTTPException
from sqlalchemy.orm import Session
import jwt
from .database import get_db
from .models import User, Role

JWT_SECRET = os.getenv("JWT_SECRET", "local-development-only-change-me")
JWT_EXPIRE_MINUTES = int(os.getenv("JWT_EXPIRE_MINUTES", "480"))


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 600_000).hex()
    return f"pbkdf2_sha256${salt}${digest}"


def verify_password(password: str, encoded: str) -> bool:
    try:
        algorithm, salt, digest = encoded.split("$", 2)
        if algorithm != "pbkdf2_sha256":
            return False
        candidate = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 600_000).hex()
        return hmac.compare_digest(candidate, digest)
    except ValueError:
        return False


def create_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {"sub": user.id, "email": user.email, "role": user.role, "iat": now, "exp": now + timedelta(minutes=JWT_EXPIRE_MINUTES)},
        JWT_SECRET,
        algorithm="HS256",
    )


def current_user(db: Session = Depends(get_db), session: str | None = Cookie(default=None)):
    if not session:
        raise HTTPException(401, "Authentication required")
    try:
        payload = jwt.decode(session, JWT_SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(401, "Your session has expired")
    user = db.get(User, payload["sub"])
    if not user:
        raise HTTPException(401, "Authentication required")
    return user


def require_marketing(user: User = Depends(current_user)):
    if user.role != Role.MARKETING.value:
        raise HTTPException(403, "Campaign planning requires the Marketing role")
    return user
