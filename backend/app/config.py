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


@lru_cache
def get_settings() -> Settings:
    return Settings()