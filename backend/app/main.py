import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.config import get_settings
from app.middleware.security_headers import SecurityHeadersMiddleware
from app.core.prod_env import require_production_env
from app.core.sms_readiness import require_production_sms
from app.telemetry.otel import init_telemetry

def _configure_app_logging() -> None:
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter("%(levelname)s %(name)s: %(message)s"))
    for name in ("gitabhyas", "gitabhyas.sms"):
        log = logging.getLogger(name)
        log.setLevel(logging.INFO)
        if not log.handlers:
            log.addHandler(handler)
        log.propagate = False


_configure_app_logging()

init_telemetry()

settings = get_settings()
require_production_sms(
    msg91_otp_enabled=settings.msg91_otp_enabled,
    msg91_authkey=settings.msg91_authkey,
)
require_production_env(
    app_env=settings.app_env,
    database_url=settings.database_url,
    redis_url=settings.redis_url,
    jwt_secret=settings.jwt_secret,
    otp_hmac_pepper=settings.otp_hmac_pepper,
    cors_origins=settings.cors_origins,
    auth_cookie_secure=settings.auth_cookie_secure,
    cashfree_enabled=settings.cashfree_enabled,
    cashfree_client_id=settings.cashfree_client_id,
    cashfree_client_secret=settings.cashfree_client_secret,
    cashfree_env=settings.cashfree_env,
    cashfree_notify_url=settings.cashfree_notify_url,
    cashfree_return_url=settings.cashfree_return_url,
    trial_duration_minutes=settings.trial_duration_minutes,
    msg91_otp_enabled=settings.msg91_otp_enabled,
)
origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]

app = FastAPI(title="Gitabhyas API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(SecurityHeadersMiddleware)

app.include_router(api_router)


@app.on_event("startup")
def _warm_gita_caches() -> None:
    from app.services.gita_data_warmup import warmup_gita_data

    warmup_gita_data()