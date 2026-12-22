from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.api.deps_support import require_support_secret
from app.schemas.support import (
    SupportFeatureFlagsPutRequest,
    SupportFeatureFlagsResponse,
    SupportSettingsRequest,
    SupportSettingsResponse,
    SupportUserEntitlementsRequest,
    SupportUserEntitlementsResponse,
)
from app.services import feature_flag_service, support_service
from app.services.support_service import SupportError

router = APIRouter(prefix="/api/support", tags=["support"])


@router.post(
    "/users/entitlements",
    response_model=SupportUserEntitlementsResponse,
    dependencies=[Depends(require_support_secret)],
)
def support_set_user_entitlements(
    body: SupportUserEntitlementsRequest,
    db: Session = Depends(get_db),
) -> SupportUserEntitlementsResponse:
    """
    Internal: grant per-user flags without a public self-serve trial.

    Header: X-Support-Secret: <SUPPORT_API_SECRET>

    Features are stored in users.metadata.support_features and merged into /api/me.
    """
    try:
        return support_service.apply_user_entitlements(db, body)
    except SupportError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.get(
    "/settings",
    response_model=SupportSettingsResponse,
    dependencies=[Depends(require_support_secret)],
)
def support_get_settings(db: Session = Depends(get_db)) -> SupportSettingsResponse:
    return SupportSettingsResponse(
        trial_self_service_enabled=feature_flag_service.is_trial_self_service_enabled(db),
    )


@router.put(
    "/settings",
    response_model=SupportSettingsResponse,
    dependencies=[Depends(require_support_secret)],
)
def support_put_settings(
    body: SupportSettingsRequest,
    db: Session = Depends(get_db),
) -> SupportSettingsResponse:
    """
    Toggle public trial for everyone: writes app_settings, then /api/me.trial
    (eligible + self_service_enabled) so the app UI follows without a rebuild.
    """
    enabled = feature_flag_service.set_trial_self_service_enabled(
        db,
        body.trial_self_service_enabled,
    )
    return SupportSettingsResponse(trial_self_service_enabled=enabled)


@router.get(
    "/feature-flags",
    response_model=SupportFeatureFlagsResponse,
    dependencies=[Depends(require_support_secret)],
)
def support_get_feature_flags(db: Session = Depends(get_db)) -> SupportFeatureFlagsResponse:
    return SupportFeatureFlagsResponse(**feature_flag_service.serialize_global(db))


@router.put(
    "/feature-flags",
    response_model=SupportFeatureFlagsResponse,
    dependencies=[Depends(require_support_secret)],
)
def support_put_feature_flags(
    body: SupportFeatureFlagsPutRequest,
    db: Session = Depends(get_db),
) -> SupportFeatureFlagsResponse:
    """
    Global bitset: flags.trial true/false. Per-user bits: POST /users/entitlements set_flags.
    """
    try:
        payload = feature_flag_service.set_global_flags(db, body.flags)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Unknown feature flag.") from exc
    return SupportFeatureFlagsResponse(**payload)