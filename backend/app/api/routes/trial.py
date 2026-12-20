import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user_id, get_db
from app.api.trial_errors import http_error_from_trial
from app.core.trial_errors import TrialError
from app.schemas.me import MeResponse
from app.services import trial_service

router = APIRouter(prefix="/api", tags=["account"])


@router.post("/trial/start", response_model=MeResponse)
def start_trial(
    user_id: uuid.UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> MeResponse:
    try:
        return trial_service.start_trial(db, user_id=user_id)
    except TrialError as exc:
        raise http_error_from_trial(exc) from exc