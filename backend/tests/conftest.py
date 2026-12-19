from contextlib import contextmanager

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.auth import get_current_user_id


DEAL_INPUT = {
    "company_name": "Acme",
    "deal_value": 25000.55,
    "stage": "Evaluation",
    "status": "Open",
}
USER_A = "11111111-1111-4111-8111-111111111111"
USER_B = "22222222-2222-4222-8222-222222222222"


@pytest.fixture
def settings(tmp_path):
    return Settings(
        _env_file=None,
        supabase_db_url=None,
        groq_api_key=None,
        hindsight_api_key=None,
        sqlite_path=tmp_path / "dealmind.sqlite3",
        cors_origins="http://localhost:5173",
    )


@pytest.fixture
def authenticated_client(settings):
    def create(user_id=USER_A):
        client = TestClient(create_app(settings))
        client.app.dependency_overrides[get_current_user_id] = lambda: user_id
        return client

    return create


@pytest.fixture
def client(authenticated_client):
    with authenticated_client() as client:
        yield client


@contextmanager
def client_for_user(settings, user_id=USER_A):
    client = TestClient(create_app(settings))
    client.app.dependency_overrides[get_current_user_id] = lambda: user_id
    with client:
        yield client


def post_deal(client, **changes):
    response = client.post("/api/deals", json={**DEAL_INPUT, **changes})
    assert response.status_code == 201, response.text
    return response.json()


def post_note(client, deal_id, content, **extra):
    response = client.post(
        f"/api/deals/{deal_id}/notes", json={"content": content, **extra}
    )
    assert response.status_code == 201, response.text
    return response.json()
