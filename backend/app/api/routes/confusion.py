from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps_entitlements import require_confusion_access
from app.schemas.confusion import ConfusionShowRequest, ConfusionShowResponse
from app.services import confusion_show_service
from app.services.confusion_show_service import AnchorChapterBeyondAccessError
from app.services.entitlement_service import ResolvedEntitlements

router = APIRouter(prefix="/api/confusion", tags=["confusion"])


@router.post("/show", response_model=ConfusionShowResponse)
def post_confusion_show(
    body: ConfusionShowRequest,
    ent: ResolvedEntitlements = Depends(require_confusion_access),
) -> ConfusionShowResponse:
    try:
        payload = confusion_show_service.build_show_for_anchor(
            body.anchor_verse_order,
            ent.max_chapter,
        )
    except AnchorChapterBeyondAccessError:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Practice śloka is outside your chapter access",
        ) from None
    return ConfusionShowResponse.model_validate(payload)