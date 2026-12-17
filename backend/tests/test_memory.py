from types import SimpleNamespace

from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.main import create_app
from app.schemas.ai import Answer
from app.services import memory_service
from conftest import post_deal, post_note


class FakeHindsight:
    def __init__(self, **_settings):
        self.retained = []
        self.recalls = []
        self.recalled_ids = []
        self.fail = False

    async def aretain(self, **request):
        self.retained.append(request)
        if self.fail:
            raise TimeoutError
        return SimpleNamespace(success=True)

    async def arecall(self, **request):
        self.recalls.append(request)
        if self.fail:
            raise TimeoutError
        return SimpleNamespace(
            results=[SimpleNamespace(document_id=document_id) for document_id in self.recalled_ids]
        )

    async def aclose(self):
        pass


def test_hindsight_recall_prioritizes_original_evidence_for_only_one_deal(monkeypatch, settings):
    monkeypatch.setattr(memory_service, "Hindsight", FakeHindsight)
    configured = settings.model_copy(update={"hindsight_api_key": SecretStr("test-hindsight-key")})
    with TestClient(create_app(configured)) as client:
        fake = client.app.state.memory.client
        deal_id = post_deal(client)["id"]
        other_id = post_deal(client, company_name="Another deal")["id"]
        oldest = post_note(client, deal_id, "The buyer postponed purchase for a security review.")
        foreign = post_note(client, other_id, "Private information from another customer.")
        for number in range(20):
            post_note(client, deal_id, f"Follow-up interaction {number}.")
        first, second, *rest = fake.retained
        assert first["bank_id"] != second["bank_id"]
        assert all(request["bank_id"] == first["bank_id"] for request in rest)
        assert oldest["memory_sync_status"] == "synced"
        assert oldest["memory_status"] == "synced"
        assert first["document_id"] == f"interaction-{oldest['id']}"
        fake.recalled_ids = [first["document_id"], second["document_id"]]

        def answer(deal, history, _question):
            records = {item.id: item for item in history}
            assert len(records) <= 20
            assert records[oldest["id"]].content == oldest["content"]
            assert foreign["id"] not in records
            return Answer(deal_id=deal.id, supporting_interaction_ids=[oldest["id"]])

        monkeypatch.setattr(client.app.state.llm, "answer", answer)
        response = client.post(
            f"/api/deals/{deal_id}/ask", json={"question": "Why was purchase postponed?"}
        )
        assert response.status_code == 200
        assert response.json()["supporting_interaction_ids"] == [oldest["id"]]
        assert fake.recalls[0]["bank_id"] == first["bank_id"]
        assert fake.recalls[0]["query"] == "Why was purchase postponed?"


def test_hindsight_timeout_keeps_the_original_and_falls_back(monkeypatch, settings):
    monkeypatch.setattr(memory_service, "Hindsight", FakeHindsight)
    configured = settings.model_copy(update={"hindsight_api_key": SecretStr("test-hindsight-key")})
    with TestClient(create_app(configured)) as client:
        client.app.state.memory.client.fail = True
        deal_id = post_deal(client)["id"]
        record = post_note(client, deal_id, "The buyer asked for the security documentation.")
        assert record["memory_status"] == "failed"
        assert record["memory_sync_status"] == "failed"
        assert client.get(f"/api/deals/{deal_id}/notes").json() == [record]

        def answer(deal, history, _question):
            assert [item.id for item in history] == [record["id"]]
            return Answer(deal_id=deal.id)

        monkeypatch.setattr(client.app.state.llm, "answer", answer)
        response = client.post(f"/api/deals/{deal_id}/ask", json={"question": "What did they ask?"})
        assert response.status_code == 200
