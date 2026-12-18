import uuid

import fakeredis

from app.adapters import redis as redis_adapter
from app.adapters.redis import get_redis_client


def setup_function() -> None:
    get_redis_client.cache_clear()
    fake = fakeredis.FakeRedis(decode_responses=True)
    redis_adapter.get_redis_client = lambda: fake  # type: ignore[assignment]


def teardown_function() -> None:
    get_redis_client.cache_clear()


def test_otp_verify_and_consume() -> None:
    redis_adapter.store_otp(purpose="signup", phone_key="919876543210", code="123456")
    assert redis_adapter.verify_and_consume_otp(
        purpose="signup", phone_key="919876543210", code="123456"
    )
    assert not redis_adapter.verify_and_consume_otp(
        purpose="signup", phone_key="919876543210", code="123456"
    )


def test_setup_token_roundtrip() -> None:
    uid = uuid.uuid4()
    token = redis_adapter.create_setup_token(user_id=uid, purpose="signup")
    consumed = redis_adapter.consume_setup_token(token)
    assert consumed is not None
    assert consumed[0] == uid
    assert consumed[1] == "signup"
    assert redis_adapter.consume_setup_token(token) is None