from __future__ import annotations

import logging
import math
from typing import Any

import httpx

from app.config import Settings
from app.core.exceptions import SmsDeliveryError
from app.core.phone import phone_digits_key

logger = logging.getLogger("gitabhyas.sms")

_MSG91_OTP_URL = "https://control.msg91.com/api/v5/otp"
_MSG91_FLOW_URL = "https://control.msg91.com/api/v5/flow"
_TWILIO_API = "https://api.twilio.com/2010-04-01"


def _msg91_mobile(e164: str) -> str:
    return phone_digits_key(e164)


def _msg91_headers(auth_key: str) -> dict[str, str]:
    return {
        "authkey": auth_key,
        "accept": "application/json",
        "content-type": "application/json",
    }


def _parse_msg91_body(data: Any) -> None:
    if not isinstance(data, dict):
        return
    if data.get("type") == "error":
        message = data.get("message") or data.get("errors") or "MSG91 rejected the request"
        raise SmsDeliveryError(str(message))


def send_msg91_otp(
    settings: Settings,
    *,
    phone: str,
    code: str,
    purpose: str,
) -> None:
    auth_key = settings.msg91_authkey.strip()
    if not auth_key or not settings.msg91_template_id:
        raise SmsDeliveryError("MSG91_AUTHKEY and MSG91_TEMPLATE_ID are required.")

    mobile = _msg91_mobile(phone)
    expiry_min = max(1, math.ceil(settings.otp_ttl_seconds / 60))

    if settings.msg91_mode == "flow":
        recipient: dict[str, str] = {"mobiles": mobile}
        recipient[settings.msg91_flow_otp_var] = code
        payload = {
            "template_id": settings.msg91_template_id,
            "short_url": "0",
            "realTimeResponse": "1",
            "recipients": [recipient],
        }
        try:
            with httpx.Client(timeout=15.0) as client:
                response = client.post(
                    _MSG91_FLOW_URL,
                    headers=_msg91_headers(auth_key),
                    json=payload,
                )
        except httpx.HTTPError as exc:
            logger.exception("MSG91 flow HTTP error purpose=%s mobile=%s", purpose, mobile)
            raise SmsDeliveryError("SMS provider unreachable.") from exc
        if response.status_code >= 400:
            logger.error("MSG91 flow status=%s body=%s", response.status_code, response.text[:500])
            raise SmsDeliveryError("SMS provider error. Try again shortly.")
        try:
            _parse_msg91_body(response.json())
        except ValueError:
            logger.error("MSG91 flow invalid JSON body=%s", response.text[:500])
            raise SmsDeliveryError("SMS provider error. Try again shortly.") from None
        return

    params = {
        "template_id": settings.msg91_template_id,
        "mobile": mobile,
        "otp": code,
        "otp_length": str(len(code)),
        "otp_expiry": str(expiry_min),
        "realTimeResponse": "1",
    }
    try:
        with httpx.Client(timeout=15.0) as client:
            response = client.post(
                _MSG91_OTP_URL,
                headers=_msg91_headers(auth_key),
                params=params,
            )
    except httpx.HTTPError as exc:
        logger.exception("MSG91 OTP HTTP error purpose=%s mobile=%s", purpose, mobile)
        raise SmsDeliveryError("SMS provider unreachable.") from exc

    if response.status_code >= 400:
        logger.error("MSG91 OTP status=%s body=%s", response.status_code, response.text[:500])
        raise SmsDeliveryError("SMS provider error. Try again shortly.")
    try:
        _parse_msg91_body(response.json())
    except ValueError:
        logger.error("MSG91 OTP invalid JSON body=%s", response.text[:500])
        raise SmsDeliveryError("SMS provider error. Try again shortly.") from None


def send_twilio_sms(
    settings: Settings,
    *,
    phone: str,
    code: str,
    purpose: str,
) -> None:
    if not settings.twilio_account_sid or not settings.twilio_auth_token:
        raise SmsDeliveryError("TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN are required.")
    if not settings.twilio_from_number and not settings.twilio_messaging_service_sid:
        raise SmsDeliveryError(
            "Set TWILIO_FROM_NUMBER or TWILIO_MESSAGING_SERVICE_SID for outbound SMS."
        )

    expiry_min = max(1, math.ceil(settings.otp_ttl_seconds / 60))
    body = f"Your Gitabhyas code is {code}. It expires in {expiry_min} minutes."
    data: dict[str, str] = {"To": phone, "Body": body}
    if settings.twilio_messaging_service_sid:
        data["MessagingServiceSid"] = settings.twilio_messaging_service_sid
    else:
        data["From"] = settings.twilio_from_number

    url = f"{_TWILIO_API}/Accounts/{settings.twilio_account_sid}/Messages.json"
    try:
        with httpx.Client(timeout=15.0) as client:
            response = client.post(
                url,
                data=data,
                auth=(settings.twilio_account_sid, settings.twilio_auth_token),
            )
    except httpx.HTTPError as exc:
        logger.exception("Twilio HTTP error purpose=%s phone=%s", purpose, phone)
        raise SmsDeliveryError("SMS provider unreachable.") from exc

    if response.status_code >= 400:
        logger.error("Twilio status=%s body=%s", response.status_code, response.text[:500])
        raise SmsDeliveryError("SMS provider error. Try again shortly.")