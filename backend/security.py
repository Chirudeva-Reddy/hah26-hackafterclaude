import hashlib
import hmac
import secrets
from datetime import timedelta, timezone

from fastapi import Depends, HTTPException, Request
from sqlalchemy import select

from .db import Login, Session, User, utc


def db_session():
    with Session() as db:
        yield db


def password_hash(password: str, salt: str | None = None):
    salt = salt or secrets.token_hex(16)
    hashed = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=16384, r=8, p=1)
    return f"{salt}:{hashed.hex()}"


def password_matches(password: str, stored: str):
    return hmac.compare_digest(password_hash(password, stored.split(":")[0]), stored)


def digest(value: str):
    return hashlib.sha256(value.encode()).hexdigest()


def sign_in(db, user: User):
    token = secrets.token_urlsafe(32)
    db.add(Login(user_id=user.id, digest=digest(token), expires=utc() + timedelta(hours=8)))
    db.commit()
    return token


def login_session(request: Request, db):
    header = request.headers.get("Authorization", "")
    if not header.startswith("Bearer ") or len(header) > 100:
        raise HTTPException(401, "Sign in to continue.")
    login = db.scalar(select(Login).where(Login.digest == digest(header[7:])))
    if not login or login.expires.replace(tzinfo=timezone.utc) <= utc():
        raise HTTPException(401, "Your session has expired. Please sign in.")
    return login


def current_user(request: Request, db=Depends(db_session)):
    return db.get(User, login_session(request, db).user_id)


def require(user, *roles):
    if user.role not in roles:
        raise HTTPException(403, "This action requires a different role.")
