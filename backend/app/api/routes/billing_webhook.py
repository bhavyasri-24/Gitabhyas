import logging

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.api.billing_errors import http_error_from_billing
from app.api.deps import get_db
from app.core.billing_errors import BillingError
from app.schemas.billing import WebhookAckResponse
from app.services import billing_service

logger = logging.getLogger("gitabhyas.billing.webhook")

router = APIRouter(prefix="/api/billing", tags=["billing"])


@router.post("/webhook/cashfree", response_model=WebhookAckResponse)
async def cashfree_webhook(
    request: Request,
    db: Session = Depends(get_db),
) -> WebhookAckResponse:
    raw_body = await request.body()
    signature = request.headers.get("x-webhook-signature")
    timestamp = request.headers.get("x-webhook-timestamp")
    try:
        billing_service.apply_cashfree_webhook(
            db,
            raw_body=raw_body,
            signature=signature,
            timestamp=timestamp,
        )
    except BillingError as exc:
        raise http_error_from_billing(exc) from exc
    except Exception:
        logger.exception("unexpected webhook error")
        raise
    return WebhookAckResponse()