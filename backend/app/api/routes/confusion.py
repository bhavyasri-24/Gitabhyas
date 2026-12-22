from fastapi import APIRouter, Depends

from app.api.deps_entitlements import require_confusion_access
from app.schemas.confusion import (
    ConfusionShowRequest,
    ConfusionShowResponse,
    ConfusionVerseOrdersResponse,
)
from app.services import confusion_index_service, confusion_show_service
from app.services.entitlement_service import ResolvedEntitlements

router = APIRouter(prefix="/api/confusion", tags=["confusion"])


@router.get("/verse-orders", response_model=ConfusionVerseOrdersResponse)
def get_confusion_verse_orders(
    _ent: ResolvedEntitlements = Depends(require_confusion_access),
) -> ConfusionVerseOrdersResponse:
    return ConfusionVerseOrdersResponse(
        verse_orders=confusion_index_service.confusion_verse_orders_for_max_chapter(
            ent.max_chapter,
        ),
    )


@router.post("/show", response_model=ConfusionShowResponse)
def post_confusion_show(
    body: ConfusionShowRequest,
    ent: ResolvedEntitlements = Depends(require_confusion_access),
) -> ConfusionShowResponse:
    payload = confusion_show_service.build_show_for_anchor(
        body.anchor_verse_order,
        ent.max_chapter,
    )
    return ConfusionShowResponse.model_validate(payload)