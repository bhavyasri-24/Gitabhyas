import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user_id, get_db
from app.schemas.me import MeProfilePatchRequest, MeResponse
from app.services import me_service

router = APIRouter(prefix="/api", tags=["account"])


@router.get("/me", response_model=MeResponse)
def get_me(
    user_id: uuid.UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> MeResponse:
    me = me_service.get_me_for_user_id(db, user_id)
    if me is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )
    return me


@router.patch("/me/profile", response_model=MeResponse)
def patch_me_profile(
    body: MeProfilePatchRequest,
    user_id: uuid.UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> MeResponse:
    me = me_service.patch_profile(db, user_id, body)
    if me is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )
    return me