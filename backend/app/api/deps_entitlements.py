import uuid

from fastapi import Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user_id, get_db
from app.services import entitlement_service
from app.services.entitlement_service import ResolvedEntitlements


def require_confusion_access(
    user_id: uuid.UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> ResolvedEntitlements:
    resolved = entitlement_service.resolve_for_user_id(db, user_id)
    if resolved is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    if not entitlement_service.has_feature(resolved, "CONFUSION"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Similar-sounding ślokas require an upgrade",
        )
    return resolved