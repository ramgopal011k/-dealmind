import json

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.main import create_app
from app.schemas.ai import INSUFFICIENT_RECORDS
from app.services import llm_service
from conftest import post_deal, post_note


@pytest.fixture
def provider(monkeypatch, settings):
    original_groq = llm_service.Groq

    def open_client(handler):
        monkeypatch.setattr(
            llm_service,
            "Groq",
            lambda **kwargs: original_groq(
                http_client=httpx.Client(transport=httpx.MockTransport(handler)), **kwargs
            ),
        )
        return TestClient(
            create_app(settings.model_copy(update={"groq_api_key": SecretStr("test-key")}))
        )

    return open_client


def completion(payload):
    return httpx.Response(
        200,
        json={
            "id": "chatcmpl-test",
            "object": "chat.completion",
            "created": 1,
            "model": "openai/gpt-oss-20b",
            "choices": [
                {
                    "index": 0,
                    "finish_reason": "stop",
                    "message": {"role": "assistant", "content": json.dumps(payload)},
                }
            ],
        },
    )


def test_meeting_briefing_and_evidence_backed_answer(provider):
    security = "The buyer asked about security and has not approved the compliance review."
    postponement = "The buyer postponed the purchase because the security review is pending."

    def respond(request):
        assert request.url.path.endswith("/chat/completions")
        body = json.loads(request.content)
        context = json.loads(body["messages"][1]["content"])
        assert context["deal"]["id"] == deal_id
        assert [item["id"] for item in context["interactions"]] == [first["id"], second["id"]]
        schema = body["response_format"]["json_schema"]
        assert schema["strict"] is True
        security_quote = {"interaction_id": first["id"], "quote": security}
        delay_quote = {"interaction_id": second["id"], "quote": postponement}
        if schema["name"] == "BriefingOutput":
            return completion(
                {
                    "overview": [delay_quote],
                    "previous_concerns": [security_quote],
                    "unresolved_objections": [security_quote],
                    "recent_developments": [delay_quote],
                    "suggested_questions": [
                        {"text": "What is still needed for approval?", "evidence": security_quote}
                    ],
                    "recommendations": [
                        {"text": "Bring the security documentation.", "evidence": delay_quote}
                    ],
                }
            )
        if context["question"] == "Why was the purchase postponed?":
            return completion({"quotes": [delay_quote], "suggestions": []})
        return completion({"quotes": [], "suggestions": []})

    with provider(respond) as client:
        deal_id = post_deal(client)["id"]
        first = post_note(client, deal_id, security)
        second = post_note(client, deal_id, postponement, interaction_type="meeting")
        other_id = post_deal(client, company_name="Other customer")["id"]
        post_note(client, other_id, "Confidential note for another deal.")

        prefix = f"/api/deals/{deal_id}"
        assert client.get(f"{prefix}/notes").json() == [first, second]
        brief = client.post(f"{prefix}/briefing")
        assert brief.status_code == 200, brief.text
        finding = {"label": security, "source_interaction_ids": [str(first["id"])]}
        assert brief.json()["risk_level"] == "high"
        assert brief.json()["previous_concerns"] == [finding]
        assert brief.json()["unresolved_objections"] == [finding]
        assert brief.json()["recent_developments"] == [postponement]
        assert brief.json()["suggested_questions"] == ["What is still needed for approval?"]
        assert brief.json()["recommendations"] == ["Bring the security documentation."]
        assert brief.json()["supporting_interaction_ids"] == [first["id"], second["id"]]
        assert [ref["interaction_id"] for ref in brief.json()["references"]] == [
            first["id"], second["id"]
        ]
        answer = client.post(f"{prefix}/ask", json={"question": "Why was the purchase postponed?"})
        assert answer.status_code == 200, answer.text
        assert postponement in answer.json()["answer"]
        assert answer.json()["supporting_interaction_ids"] == [second["id"]]
        assert answer.json()["evidence"] == [{
            "interaction_id": second["id"], "quote": postponement,
            "type": "meeting", "date": second["timestamp"],
        }]
        unknown = client.post(f"{prefix}/ask", json={"question": "Who signed the agreement?"})
        assert unknown.status_code == 200
        assert unknown.json()["answer"] == INSUFFICIENT_RECORDS
        assert unknown.json()["supporting_interaction_ids"] == []


@pytest.mark.parametrize("use_other_deal", [True, False])
def test_invalid_citations_are_dropped_not_fatal(provider, use_other_deal):
    note_text = "The buyer asked about data retention."

    def respond(_request):
        citation = {"interaction_id": note_id, "quote": quote}
        return completion({"quotes": [citation], "suggestions": []})

    with provider(respond) as client:
        deal_id = post_deal(client)["id"]
        note = post_note(client, deal_id, note_text)
        other_id = post_deal(client, company_name="Other customer")["id"]
        other_note = post_note(client, other_id, note_text)
        note_id = other_note["id"] if use_other_deal else note["id"]
        quote = note_text if use_other_deal else "The buyer approved the contract."
        response = client.post(f"/api/deals/{deal_id}/ask", json={"question": "What happened?"})
        assert response.status_code == 200, response.text
        assert response.json()["answer"] == INSUFFICIENT_RECORDS
        assert response.json()["evidence"] == []


def test_partial_citations_keep_only_verified_evidence(provider):
    note_text = "The buyer asked about data retention."
    other_text = "The buyer asked about pricing."

    def respond(_request):
        return completion({"quotes": [
            {"interaction_id": note_id, "quote": note_text},
            {"interaction_id": note_id, "quote": "Never said this."},
            {"interaction_id": other_id, "quote": other_text},
        ], "suggestions": []})

    with provider(respond) as client:
        deal_id = post_deal(client)["id"]
        note = post_note(client, deal_id, note_text)
        other_id = post_deal(client, company_name="Other customer")["id"]
        other_note = post_note(client, other_id, other_text)
        note_id, other_id = note["id"], other_note["id"]
        response = client.post(f"/api/deals/{deal_id}/ask", json={"question": "What happened?"})
        assert response.status_code == 200
        assert [ref["interaction_id"] for ref in response.json()["evidence"]] == [note_id]


def test_ai_without_key_or_history(client):
    deal_id = post_deal(client)["id"]
    prefix = f"/api/deals/{deal_id}"
    empty = client.post(f"{prefix}/ask", json={"question": "What happened?"})
    assert empty.status_code == 200
    assert empty.json()["answer"] == INSUFFICIENT_RECORDS
    briefing = client.post(f"{prefix}/briefing")
    assert briefing.status_code == 200
    assert briefing.json()["supporting_interaction_ids"] == []
    assert client.post(f"{prefix}/ask", json={"question": "  "}).status_code == 422

    post_note(client, deal_id, "The buyer asked for a security review.")
    unavailable = client.post(f"{prefix}/briefing")
    assert unavailable.status_code == 503
    assert unavailable.json() == {"detail": "Groq is not configured"}
