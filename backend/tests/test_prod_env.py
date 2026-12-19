from app.core.prod_env import ProdEnvError, require_production_env
import pytest


def _production(**overrides: object) -> dict[str, object]:
    base: dict[str, object] = {
        "app_env": "production",
        "database_url": "postgresql+psycopg2://u:p@db.example:5432/postgres",
        "redis_url": "rediss://default:secret@redis.example:6379",
        "jwt_secret": "a" * 32,
        "otp_hmac_pepper": "b" * 32,
        "cors_origins": "https://gitabhyas-web.onrender.com",
        "auth_cookie_secure": True,
        "cashfree_enabled": False,
        "trial_duration_minutes": 0,
        "msg91_otp_enabled": True,
    }
    base.update(overrides)
    return base


def test_local_env_skips_checks() -> None:
    require_production_env(**_production(app_env="local", database_url="", jwt_secret="short"))  # type: ignore[arg-type]


def test_production_accepts_complete_env() -> None:
    require_production_env(**_production())  # type: ignore[arg-type]


def test_production_rejects_dev_placeholders_and_billing() -> None:
    with pytest.raises(ProdEnvError) as exc:
        require_production_env(
            **_production(  # type: ignore[arg-type]
                jwt_secret="change-me-use-openssl-rand-hex-32",
                otp_hmac_pepper="change-me-otp-pepper",
                cors_origins="http://localhost:5173",
                auth_cookie_secure=False,
                cashfree_enabled=True,
                trial_duration_minutes=10,
                msg91_otp_enabled=False,
                database_url="",
                redis_url="localhost",
            )
        )
    message = str(exc.value)
    assert "DATABASE_URL" in message
    assert "REDIS_URL" in message
    assert "JWT_SECRET" in message
    assert "OTP_HMAC_PEPPER" in message
    assert "CORS_ORIGINS" in message
    assert "AUTH_COOKIE_SECURE" in message
    assert "CASHFREE_ENABLED" in message
    assert "TRIAL_DURATION_MINUTES" in message
    assert "MSG91_OTP_ENABLED" in message
