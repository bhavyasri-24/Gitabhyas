from collections.abc import Generator
import uuid

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.api.auth_errors import http_error_from_auth
from app.core.exceptions import AuthError
from app.db.session import get_db as _get_db
from app.repositories import user_repo
from app.services import session_service

_bearer = HTTPBearer(auto_error=False)


def get_db() -> Generator[Session, None, None]:
    yield from _get_db()


def get_current_user_id(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> uuid.UUID:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    try:
        user_id, _ = session_service.get_user_from_access_token(db, credentials.credentials)
    except AuthError as exc:
        raise http_error_from_auth(exc) from exc
    if not user_repo.get_by_id(db, user_id):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user_id