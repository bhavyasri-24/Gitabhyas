import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.config import get_settings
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
origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]

app = FastAPI(title="Gitabhyas API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)