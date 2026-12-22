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

    # local (default) skips production boot checks. Set production on Render only.
    app_env: str = "local"
    database_url: str = ""
    redis_url: str = "redis://localhost:6379/0"
    jwt_secret: str = "dev-only-change-me"
    jwt_access_ttl_seconds: int = 900
    jwt_refresh_ttl_seconds: int = 60 * 60 * 24 * 30
    otp_ttl_seconds: int = 300
    otp_resend_cooldown_seconds: int = 10
    setup_token_ttl_seconds: int = 600
    # Production real SMS (MSG91 widget): LIVE_OTP=true. Local: false → /auth/send-otp + Redis log.
    msg91_otp_enabled: bool = Field(
        default=False,
        validation_alias=AliasChoices("LIVE_OTP", "MSG91_OTP_ENABLED"),
    )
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
    cashfree_enabled: bool = False
    cashfree_client_id: str = ""
    cashfree_client_secret: str = ""
    cashfree_env: str = "sandbox"
    cashfree_api_version: str = "2023-08-01"
    cashfree_return_url: str = "http://localhost:5173/billing/return"
    cashfree_notify_url: str = ""
    cashfree_order_ttl_minutes: int = 30
    billing_checkout_rate_per_user_hour: int = 10
    billing_checkout_rate_per_ip_hour: int = 30
    billing_period_days: int = 30
    trial_days: int = 3
    # When > 0, overrides trial_days (local testing — e.g. 10 = ten-minute trial).
    trial_duration_minutes: int = 0
    # Fallback if feature_flag_buckets has no trial row. Support feature-flags API overrides.
    trial_self_service_enabled: bool = False
    # X-Support-Secret header for POST /api/support/users/entitlements (empty = route disabled).
    support_api_secret: str = ""


@lru_cache
def get_settings() -> Settings:
    return Settings()