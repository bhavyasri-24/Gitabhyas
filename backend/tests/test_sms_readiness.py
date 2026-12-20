import pytest

from app.core.sms_readiness import SmsConfigError, otp_mode, require_production_sms


def test_local_otp_does_not_require_authkey() -> None:
    require_production_sms(msg91_otp_enabled=False, msg91_authkey="")


def test_msg91_requires_authkey() -> None:
    with pytest.raises(SmsConfigError, match="MSG91_AUTHKEY"):
        require_production_sms(msg91_otp_enabled=True, msg91_authkey="  ")


def test_msg91_accepts_authkey() -> None:
    require_production_sms(msg91_otp_enabled=True, msg91_authkey="server-key")


def test_otp_mode_labels() -> None:
    assert otp_mode(msg91_otp_enabled=False) == "local"
    assert otp_mode(msg91_otp_enabled=True) == "msg91"
