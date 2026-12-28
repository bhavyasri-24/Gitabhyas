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


def _live_cashfree() -> dict[str, object]:
    return {
        "cashfree_enabled": True,
        "cashfree_client_id": "CF_LIVE_APP_12345",
        "cashfree_client_secret": "cfsk_ma_prod_" + ("x" * 24),
        "cashfree_env": "production",
        "cashfree_notify_url": "https://api.example.com/api/billing/webhook/cashfree",
        "cashfree_return_url": "https://web.example.com/billing/return",
    }


def test_local_env_skips_checks() -> None:
    require_production_env(**_production(app_env="local", database_url="", jwt_secret="short"))  # type: ignore[arg-type]


def test_production_accepts_complete_env() -> None:
    require_production_env(**_production())  # type: ignore[arg-type]


def test_production_accepts_billing_when_configured() -> None:
    require_production_env(**_production(**_live_cashfree()))  # type: ignore[arg-type]


def test_production_rejects_billing_without_credentials() -> None:
    with pytest.raises(ProdEnvError) as exc:
        require_production_env(**_production(cashfree_enabled=True))  # type: ignore[arg-type]
    message = str(exc.value)
    assert "CASHFREE_CLIENT_ID" in message
    assert "CASHFREE_NOTIFY_URL" in message


def test_production_rejects_dev_placeholders() -> None:
    with pytest.raises(ProdEnvError) as exc:
        require_production_env(
            **_production(  # type: ignore[arg-type]
                jwt_secret="change-me-use-openssl-rand-hex-32",
                otp_hmac_pepper="change-me-otp-pepper",
                cors_origins="http://localhost:5173",
                auth_cookie_secure=False,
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
    assert "TRIAL_DURATION_MINUTES" in message
    assert "MSG91_OTP_ENABLED" in message


def test_production_rejects_sandbox_cashfree_keys() -> None:
    live = _live_cashfree()
    live["cashfree_client_id"] = "TEST11427715c02bf9b6fe6f67c7b5fe51772411"
    with pytest.raises(ProdEnvError) as exc:
        require_production_env(**_production(**live))  # type: ignore[arg-type]
    assert "live key" in str(exc.value).lower()