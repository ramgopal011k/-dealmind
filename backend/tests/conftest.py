import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


DEAL_INPUT = {
    "company_name": "Acme",
    "deal_value": 25000.55,
    "stage": "Evaluation",
    "status": "Open",
}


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
def client(settings):
    with TestClient(create_app(settings)) as client:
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
