from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.main import create_app


def test_optional_api_key_protects_routes_but_not_health(settings):
    protected = settings.model_copy(update={"api_key": SecretStr("secret-key")})
    with TestClient(create_app(protected)) as client:
        assert client.get("/api/health").status_code == 200
        assert client.get("/api/deals").status_code == 401
        assert client.get("/api/deals", headers={"X-API-Key": "wrong"}).status_code == 401
        response = client.get("/api/deals", headers={"X-API-Key": "secret-key"})
        assert response.status_code == 200
        assert response.json() == []


def test_rate_limit_returns_429_with_retry_after(settings):
    limited = settings.model_copy(update={"rate_limit_per_minute": 2})
    with TestClient(create_app(limited)) as client:
        for _ in range(5):
            assert client.get("/api/health").status_code == 200
        assert client.get("/api/deals").status_code == 200
        assert client.get("/api/deals").status_code == 200
        blocked = client.get("/api/deals")
        assert blocked.status_code == 429
        assert blocked.json() == {"detail": "Too many requests. Please slow down."}
        assert int(blocked.headers["retry-after"]) >= 1
