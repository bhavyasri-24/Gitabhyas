from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

_EXPECTED_ALWAYS = {
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
    "referrer-policy": "no-referrer",
    "cache-control": "no-store",
}


def _assert_security_headers(response, *, hsts: bool) -> None:
    for key, value in _EXPECTED_ALWAYS.items():
        assert response.headers.get(key) == value, key
    assert response.headers.get("permissions-policy")
    assert response.headers.get("cross-origin-resource-policy") == "same-site"
    if hsts:
        assert response.headers.get("strict-transport-security", "").startswith("max-age=")
    else:
        assert "strict-transport-security" not in response.headers


def test_health_has_security_headers() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    hsts = response.json().get("env") == "production"
    _assert_security_headers(response, hsts=hsts)


def test_auth_route_has_security_headers() -> None:
    response = client.post("/auth/status", json={"phone": "not-a-phone"})
    assert response.status_code == 400
    _assert_security_headers(response, hsts=False)


def test_billing_webhook_path_has_security_headers() -> None:
    response = client.post("/api/billing/webhook/cashfree", content=b"{}")
    assert response.status_code in (400, 401, 422)
    _assert_security_headers(response, hsts=False)