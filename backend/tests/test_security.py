import sqlite3

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.main import create_app
from conftest import USER_A, USER_B, client_for_user, post_deal, post_note


def test_health_includes_security_headers(settings):
    with TestClient(create_app(settings)) as client:
        response = client.get("/api/health")
        assert response.headers["x-content-type-options"] == "nosniff"
        assert response.headers["x-frame-options"] == "DENY"
        assert response.headers["referrer-policy"] == "strict-origin-when-cross-origin"
        assert response.headers["permissions-policy"] == (
            "camera=(), microphone=(), geolocation=()"
        )


def test_vercel_requires_supabase_auth_and_durable_database(settings, monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    with pytest.raises(
        RuntimeError,
        match="SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_DB_URL",
    ):
        with TestClient(create_app(settings)):
            pass


def test_optional_api_key_protects_routes_but_not_health(settings):
    protected = settings.model_copy(update={"api_key": SecretStr("secret-key")})
    with client_for_user(protected) as client:
        assert client.get("/api/health").status_code == 200
        assert client.get("/api/deals").status_code == 401
        assert client.get("/api/deals", headers={"X-API-Key": "wrong"}).status_code == 401
        response = client.get("/api/deals", headers={"X-API-Key": "secret-key"})
        assert response.status_code == 200
        assert response.json() == []


def test_rate_limit_returns_429_with_retry_after(settings):
    limited = settings.model_copy(update={"rate_limit_per_minute": 2})
    with client_for_user(limited) as client:
        for _ in range(5):
            assert client.get("/api/health").status_code == 200
        assert client.get("/api/deals").status_code == 200
        assert client.get("/api/deals").status_code == 200
        blocked = client.get("/api/deals")
        assert blocked.status_code == 429
        assert blocked.json() == {"detail": "Too many requests. Please slow down."}
        assert int(blocked.headers["retry-after"]) >= 1


def test_missing_supabase_bearer_token_is_rejected(settings):
    with TestClient(create_app(settings)) as client:
        assert client.get("/api/health").status_code == 200
        for path in ("/api/deals", "/api/tasks", "/api/dashboard", "/api/intelligence"):
            response = client.get(path)
            assert response.status_code == 401
            assert response.json() == {"detail": "Missing or invalid bearer token"}

    protected = settings.model_copy(update={"api_key": SecretStr("shared-secret")})
    with TestClient(create_app(protected)) as client:
        response = client.get("/api/deals", headers={"X-API-Key": "shared-secret"})
        assert response.status_code == 401
        assert response.json() == {"detail": "Missing or invalid bearer token"}


def test_valid_supabase_token_uses_authenticated_uuid(settings, monkeypatch):
    configured = settings.model_copy(update={
        "supabase_url": "https://tenant.supabase.co",
        "supabase_anon_key": SecretStr("public-anon-key"),
    })
    user_id = "33333333-3333-4333-8333-333333333333"

    class Response:
        status_code = 200

        @staticmethod
        def json():
            return {"id": user_id}

    class Client:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *_args):
            return None

        async def get(self, _url, headers):
            assert headers["Authorization"] == "Bearer valid-token"
            assert headers["apikey"] == "public-anon-key"
            return Response()

    monkeypatch.setattr("app.auth.create_auth_client", Client)
    with TestClient(create_app(configured)) as client:
        response = client.post(
            "/api/deals",
            headers={"Authorization": "Bearer valid-token"},
            json={"company_name": "Authenticated", "deal_value": 1, "stage": "Discovery", "status": "Open"},
        )
        assert response.status_code == 201
        assert client.get("/api/deals", headers={"Authorization": "Bearer valid-token"}).json()[0][
            "company_name"
        ] == "Authenticated"


def test_invalid_supabase_token_is_rejected_and_verified_with_anon_key(settings, monkeypatch):
    configured = settings.model_copy(update={
        "supabase_url": "https://tenant.supabase.co",
        "supabase_anon_key": SecretStr("public-anon-key"),
    })

    class Response:
        status_code = 401

    class Client:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *_args):
            return None

        async def get(self, url, headers):
            assert url == "https://tenant.supabase.co/auth/v1/user"
            assert headers == {
                "apikey": "public-anon-key",
                "Authorization": "Bearer invalid-token",
            }
            return Response()

    monkeypatch.setattr("app.auth.create_auth_client", Client)
    with TestClient(create_app(configured)) as client:
        response = client.get("/api/deals", headers={"Authorization": "Bearer invalid-token"})
        assert response.status_code == 401
        assert response.json() == {"detail": "Invalid or expired bearer token"}


def test_missing_supabase_provider_configuration_returns_clear_503(settings):
    with TestClient(create_app(settings)) as client:
        response = client.get("/api/deals", headers={"Authorization": "Bearer token"})
        assert response.status_code == 503
        assert response.json() == {"detail": "Supabase authentication is not configured"}


def test_existing_sqlite_tables_migrate_nullable_owners_without_claiming_legacy_rows(settings):
    with sqlite3.connect(settings.sqlite_path) as connection:
        connection.executescript(
            """
            CREATE TABLE deals (
                id INTEGER PRIMARY KEY,
                company_name VARCHAR(200) NOT NULL,
                deal_value NUMERIC(12, 2) NOT NULL,
                stage VARCHAR(80) NOT NULL,
                status VARCHAR(80) NOT NULL,
                created_at DATETIME NOT NULL
            );
            CREATE TABLE tasks (
                id INTEGER PRIMARY KEY,
                title VARCHAR(200) NOT NULL,
                description TEXT NOT NULL,
                deal_id INTEGER,
                due_date DATE,
                status VARCHAR(4) NOT NULL,
                created_at DATETIME NOT NULL
            );
            INSERT INTO deals VALUES (1, 'Legacy deal', 100, 'Discovery', 'Open', '2026-01-01');
            INSERT INTO tasks VALUES (1, 'Legacy task', '', 1, NULL, 'open', '2026-01-01');
            """
        )

    with client_for_user(settings, USER_A) as client:
        assert client.get("/api/deals").json() == []
        assert client.get("/api/tasks").json() == []
        with client.app.state.database.engine.connect() as connection:
            assert connection.exec_driver_sql(
                "SELECT owner_id FROM deals WHERE id = 1"
            ).scalar_one() is None
            assert connection.exec_driver_sql(
                "SELECT owner_id FROM tasks WHERE id = 1"
            ).scalar_one() is None


def test_owner_isolation_for_deals_tasks_interactions_and_intelligence(settings):
    with client_for_user(settings, USER_B) as client_b:
        deal = post_deal(client_b)
        interaction = post_note(client_b, deal["id"], "Private customer concern.")
        task = client_b.post(
            "/api/tasks", json={"title": "Private follow-up", "deal_id": deal["id"]}
        ).json()

    with client_for_user(settings, USER_A) as client_a:
        own_deal = post_deal(client_a, company_name="User A")
        own_interaction = post_note(client_a, own_deal["id"], "User A's private note.")
        assert client_a.get(f"/api/deals/{deal['id']}").status_code == 404
        assert client_a.patch(
            f"/api/deals/{deal['id']}", json={"company_name": "Stolen"}
        ).status_code == 404
        assert client_a.delete(f"/api/deals/{deal['id']}").status_code == 404
        assert client_a.get(f"/api/deals/{deal['id']}/interactions").status_code == 404
        assert client_a.patch(
            f"/api/deals/{deal['id']}/interactions/{interaction['id']}",
            json={"content": "Changed"},
        ).status_code == 404
        assert client_a.delete(
            f"/api/deals/{deal['id']}/interactions/{interaction['id']}"
        ).status_code == 404
        assert client_a.patch(
            f"/api/deals/{own_deal['id']}/interactions/{interaction['id']}",
            json={"content": "Changed"},
        ).status_code == 404

        assert all(item["id"] != task["id"] for item in client_a.get("/api/tasks").json())
        assert client_a.patch(
            f"/api/tasks/{task['id']}", json={"title": "Changed"}
        ).status_code == 404
        assert client_a.delete(f"/api/tasks/{task['id']}").status_code == 404
        assert client_a.post(
            "/api/tasks", json={"title": "Cross-tenant link", "deal_id": deal["id"]}
        ).status_code == 404
        assert client_a.get("/api/tasks").json() == []
        intelligence = client_a.get("/api/intelligence").json()
        assert {item["id"] for item in intelligence["deals"]} == {own_deal["id"]}
        assert {item["id"] for item in intelligence["interactions"]} == {
            own_interaction["id"]
        }
        assert client_a.get("/api/dashboard").json()["metrics"]["total_deals"] == 1
        assert all(item["company_name"] == "User A" for item in intelligence["interactions"])

    with client_for_user(settings, USER_B) as client_b:
        assert client_b.get(f"/api/deals/{deal['id']}").status_code == 200
        assert client_b.get(f"/api/deals/{deal['id']}/interactions").json() == [interaction]
        assert client_b.get("/api/tasks").json() == [task]
