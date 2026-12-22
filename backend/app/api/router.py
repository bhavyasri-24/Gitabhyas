from fastapi import APIRouter

from app.api.routes import (
    auth_otp,
    auth_sessions,
    billing_checkout,
    billing_webhook,
    confusion,
    health,
    me,
    support,
    trial,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth_otp.router)
api_router.include_router(auth_sessions.router)
api_router.include_router(me.router)
api_router.include_router(confusion.router)
api_router.include_router(trial.router)
api_router.include_router(support.router)
api_router.include_router(billing_checkout.router)
api_router.include_router(billing_webhook.router)