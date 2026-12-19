from functools import lru_cache

from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    database_url: str = ""
    redis_url: str = "redis://localhost:6379/0"
    jwt_secret: str = "dev-only-change-me"
    jwt_access_ttl_seconds: int = 900
    jwt_refresh_ttl_seconds: int = 60 * 60 * 24 * 30
    otp_ttl_seconds: int = 300
    otp_resend_cooldown_seconds: int = 10
    setup_token_ttl_seconds: int = 600
    # Production: true + widget env on frontend. Local/test: false → /auth/send-otp + Redis.
    msg91_otp_enabled: bool = False
    otp_hmac_pepper: str = "dev-otp-pepper-change-me"
    sms_dry_run: bool = True
    # msg91 (India DLT) | twilio
    sms_provider: str = "msg91"
    msg91_authkey: str = Field(
        default="",
        validation_alias=AliasChoices("MSG91_AUTHKEY", "MSG91_AUTH_KEY"),
    )
    msg91_template_id: str = ""
    # otp = MSG91 SendOTP API (?otp=our_code); flow = /api/v5/flow + template variable
    msg91_mode: str = "otp"
    msg91_flow_otp_var: str = "otp"
    twilio_account_sid: str = ""
    twilio_auth_token: str = ""
    twilio_from_number: str = ""
    twilio_messaging_service_sid: str = ""
    refresh_cookie_name: str = "gitabhyas_refresh"
    # Set true in production behind HTTPS (refresh cookie Secure flag).
    auth_cookie_secure: bool = False
    otel_exporter_otlp_endpoint: str = ""
    otel_service_name: str = "gitabhyas-api"
    cors_origins: str = "http://localhost:5173"


@lru_cache
def get_settings() -> Settings:
    return Settings()