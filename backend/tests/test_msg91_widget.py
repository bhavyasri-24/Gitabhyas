from unittest.mock import MagicMock, patch

import pytest

from app.adapters.msg91_widget import verify_widget_access_token
from app.core.exceptions import AuthError
from app.services import auth_service


def test_verify_widget_access_token_success():
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = {"type": "success", "message": "verified"}

    mock_client = MagicMock()
    mock_client.__enter__.return_value = mock_client
    mock_client.post.return_value = mock_response

    with patch("app.adapters.msg91_widget.resolve_msg91_authkey", return_value="secret"):
        with patch("app.adapters.msg91_widget.httpx.Client", return_value=mock_client):
            data = verify_widget_access_token("jwt-token")
    assert data["type"] == "success"
    _args, kwargs = mock_client.post.call_args
    assert kwargs["json"]["access-token"] == "jwt-token"
    assert kwargs["json"]["authkey"] == "secret"


def test_verify_widget_access_token_rejected():
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = {"type": "error", "message": "expired"}

    mock_client = MagicMock()
    mock_client.__enter__.return_value = mock_client
    mock_client.post.return_value = mock_response

    with patch("app.adapters.msg91_widget.resolve_msg91_authkey", return_value="secret"):
        with patch("app.adapters.msg91_widget.httpx.Client", return_value=mock_client):
            with pytest.raises(AuthError, match="expired"):
                verify_widget_access_token("bad")