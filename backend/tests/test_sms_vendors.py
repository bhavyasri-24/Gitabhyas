from unittest.mock import MagicMock, patch

import pytest

from app.adapters.sms import send_otp_sms
from app.adapters.sms_vendors import send_msg91_otp
from app.config import Settings
from app.core.exceptions import SmsDeliveryError


def _settings(**overrides: object) -> Settings:
    base = {
        "sms_dry_run": False,
        "sms_provider": "msg91",
        "msg91_authkey": "test-auth-key",
        "msg91_template_id": "tmpl-123",
        "msg91_mode": "otp",
        "otp_ttl_seconds": 300,
    }
    base.update(overrides)
    return Settings(**base)  # type: ignore[arg-type]


def test_send_otp_sms_dry_run_does_not_call_http():
    settings = _settings(sms_dry_run=True)
    with patch("app.adapters.sms.get_settings", return_value=settings):
        with patch("httpx.Client") as client_cls:
            send_otp_sms(phone="+919876543210", code="123456", purpose="signup")
            client_cls.assert_not_called()


def test_msg91_otp_success():
    settings = _settings()
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = {"type": "success", "message": "ok"}

    mock_client = MagicMock()
    mock_client.__enter__.return_value = mock_client
    mock_client.post.return_value = mock_response

    with patch("app.adapters.sms_vendors.httpx.Client", return_value=mock_client):
        send_msg91_otp(settings, phone="+919876543210", code="123456", purpose="signup")

    mock_client.post.assert_called_once()
    _args, kwargs = mock_client.post.call_args
    assert "otp" in kwargs["params"]
    assert kwargs["params"]["otp"] == "123456"
    assert kwargs["params"]["mobile"] == "919876543210"


def test_msg91_error_response_raises():
    settings = _settings()
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = {"type": "error", "message": "Invalid template"}

    mock_client = MagicMock()
    mock_client.__enter__.return_value = mock_client
    mock_client.post.return_value = mock_response

    with patch("app.adapters.sms_vendors.httpx.Client", return_value=mock_client):
        with pytest.raises(SmsDeliveryError, match="Invalid template"):
            send_msg91_otp(settings, phone="+919876543210", code="123456", purpose="signup")


def test_msg91_missing_config():
    settings = _settings(msg91_authkey="")
    with pytest.raises(SmsDeliveryError, match="MSG91_AUTHKEY"):
        send_msg91_otp(settings, phone="+919876543210", code="123456", purpose="signup")