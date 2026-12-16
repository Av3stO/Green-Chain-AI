import jwt
from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_access_token
from app.models import Company, User


def get_token(request: Request) -> str | None:
    header = request.headers.get("authorization", "")
    if header.lower().startswith("bearer "):
        return header.split(" ", 1)[1].strip()
    return request.cookies.get("gc_session")


def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    token = get_token(request)
    if not token:
        raise HTTPException(status_code=401, detail="Sign in to continue.")
    try:
        payload = decode_access_token(token)
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Your session has expired. Sign in again.") from None
    user = db.get(User, payload.get("sub"))
    if user is None and payload.get("email"):
        user = db.query(User).filter(User.email == payload.get("email")).one_or_none()
    if user is None or user.status != "active":
        raise HTTPException(status_code=401, detail="This account cannot sign in.")
    if request.method in {"POST", "PATCH", "PUT", "DELETE"} and request.cookies.get("gc_session") and not header_ok(request):
        raise HTTPException(status_code=403, detail="The request was missing the application security header.")
    return user


def header_ok(request: Request) -> bool:
    return request.headers.get("x-requested-with", "").lower() == "greenchain"


def require_roles(*roles: str):
    def checker(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status_code=403, detail="You do not have permission for this action.")
        return user

    return checker


def owned_company(user: User, db: Session) -> Company:
    company = db.query(Company).filter(Company.owner_user_id == user.id).one_or_none()
    if company is None:
        raise HTTPException(status_code=404, detail="Create a company profile before continuing.")
    return company
