"""Boot checks for APP_ENV=production. Local default skips these rules."""

_DEV_SECRETS = frozenset(
    {
        "dev-only-change-me",
        "change-me-use-openssl-rand-hex-32",
        "dev-otp-pepper-change-me",
        "change-me-otp-pepper",
    }
)


class ProdEnvError(RuntimeError):
    """Raised when APP_ENV=production is missing required settings."""


def _secret_ok(value: str) -> bool:
    cleaned = value.strip()
    return len(cleaned) >= 32 and cleaned not in _DEV_SECRETS


def require_production_env(
    *,
    app_env: str,
    database_url: str,
    redis_url: str,
    jwt_secret: str,
    otp_hmac_pepper: str,
    cors_origins: str,
    auth_cookie_secure: bool,
    cashfree_enabled: bool,
    trial_duration_minutes: int,
    msg91_otp_enabled: bool,
) -> None:
    """Refuse to boot a production process with dev defaults or billing left on."""
    if app_env.strip().lower() != "production":
        return

    errors: list[str] = []
    db = database_url.strip()
    if not db.startswith("postgresql"):
        errors.append("DATABASE_URL must be a postgresql URL.")

    redis = redis_url.strip()
    if not (redis.startswith("redis://") or redis.startswith("rediss://")):
        errors.append("REDIS_URL must start with redis:// or rediss://.")

    if not _secret_ok(jwt_secret):
        errors.append("JWT_SECRET must be at least 32 characters and not a dev placeholder.")
    if not _secret_ok(otp_hmac_pepper):
        errors.append("OTP_HMAC_PEPPER must be at least 32 characters and not a dev placeholder.")

    origins = [part.strip() for part in cors_origins.split(",") if part.strip()]
    if not origins or any(not origin.startswith("https://") for origin in origins):
        errors.append("CORS_ORIGINS must list https origins only (the production web URL).")

    if not auth_cookie_secure:
        errors.append("AUTH_COOKIE_SECURE must be true behind HTTPS.")
    if cashfree_enabled:
        errors.append("CASHFREE_ENABLED must be false for this V1 deploy (billing on hold).")
    if trial_duration_minutes != 0:
        errors.append("TRIAL_DURATION_MINUTES must be 0 in production (use TRIAL_DAYS).")
    if not msg91_otp_enabled:
        errors.append("MSG91_OTP_ENABLED must be true in production (real SMS via the widget).")

    if errors:
        raise ProdEnvError("Production environment is incomplete:\n- " + "\n- ".join(errors))
