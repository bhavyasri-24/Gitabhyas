from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    database_url: str = ""
    redis_url: str = "redis://localhost:6379/0"
    jwt_secret: str = "dev-only-change-me"
    jwt_access_ttl_seconds: int = 900
    jwt_refresh_ttl_seconds: int = 60 * 60 * 24 * 30
    otp_ttl_seconds: int = 300
    setup_token_ttl_seconds: int = 600
    otp_hmac_pepper: str = "dev-otp-pepper-change-me"
    sms_dry_run: bool = True
    refresh_cookie_name: str = "gitabhyas_refresh"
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


@lru_cache
def get_settings() -> Settings:
    return Settings()