from conftest import DEAL_INPUT, client_for_user, post_deal, post_note


def test_health_and_cors(client):
    assert client.get("/api/health").json() == {"status": "ok", "service": "DealMind API"}
    headers = {
        "Origin": "http://localhost:5173",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "Content-Type, Authorization, apikey",
    }
    response = client.options("/api/deals", headers=headers)
    assert response.headers["access-control-allow-origin"] == headers["Origin"]
    allowed_headers = response.headers["access-control-allow-headers"].lower()
    assert "authorization" in allowed_headers
    assert "apikey" in allowed_headers
    response = client.options("/api/deals", headers={**headers, "Origin": "https://other.test"})
    assert "access-control-allow-origin" not in response.headers


def test_deals_and_notes_persist_across_app_startup(settings):
    with client_for_user(settings) as client:
        assert client.get("/api/deals").json() == []
        deal = post_deal(client)
        other_deal = post_deal(client, company_name="Other customer")
        first = post_note(
            client, deal["id"], "The buyer asked about security.", interaction_type="call"
        )
        second = post_note(client, deal["id"], "Purchase postponed until the security review.")
        post_note(client, other_deal["id"], "Separate customer record.")

    with client_for_user(settings) as client:
        summaries = client.get("/api/deals").json()
        assert [item["id"] for item in summaries] == [other_deal["id"], deal["id"]]
        assert summaries[1]["interaction_count"] == 2
        detail = client.get(f"/api/deals/{deal['id']}").json()
        assert detail["company_name"] == deal["company_name"]
        assert detail["interactions"] == [first, second]
        assert deal["deal_value"] == DEAL_INPUT["deal_value"]
        assert deal["created_at"].endswith("Z")
        assert client.get(f"/api/deals/{deal['id']}/notes").json() == [first, second]
        assert first["interaction_type"] == "call"
        assert second["interaction_type"] == "note"
        assert second["timestamp"].endswith("Z")
        assert second["memory_sync_status"] == "not_configured"


def test_missing_deals_and_invalid_inputs(client):
    assert client.get("/api/deals/999").status_code == 404
    assert client.get("/api/deals/999/notes").status_code == 404
    assert client.post("/api/deals/999/notes", json={"content": "Example"}).status_code == 404
    assert client.get("/api/deals/0").status_code == 422
    for invalid in ({"company_name": "  "}, {"deal_value": -1}, {"deal_value": "0.001"}):
        assert client.post("/api/deals", json={**DEAL_INPUT, **invalid}).status_code == 422
    deal_id = post_deal(client)["id"]
    assert client.post(f"/api/deals/{deal_id}/notes", json={"content": "  "}).status_code == 422


def test_frontend_create_timeline_search_and_dashboard(client):
    response = client.post("/api/deals", json={
        "company": "Acme Technologies", "value": 1500000, "stage": "Discovery", "status": "New",
    })
    assert response.status_code == 201, response.text
    deal = response.json()
    assert deal["company_name"] == "Acme Technologies"
    assert deal["deal_value"] == 1500000
    path = f"/api/deals/{deal['id']}"
    first = client.post(f"{path}/interactions", json={
        "type": "call", "title": "Purchase postponed", "content": "Purchase postponed for review.",
    })
    second = client.post(f"{path}/interactions", json={
        "type": "meeting", "title": "Another delay", "content": "Purchase postponed again in the meeting.",
    })
    assert first.status_code == second.status_code == 201
    assert first.json()["title"] == "Purchase postponed"
    assert first.json()["interaction_type"] == "call"
    assert first.json()["memory_status"] == "synced"
    assert first.json()["memory_sync_status"] == "not_configured"
    interactions = [first.json(), second.json()]
    assert client.get(f"{path}/interactions").json() == interactions
    detail = client.get(path).json()
    assert detail["interactions"] == interactions
    assert detail["last_interaction_at"] == second.json()["timestamp"]
    # Risk is reported separately; the stored status is never overwritten.
    assert detail["status"] == "New"
    assert detail["recorded_status"] == "New"
    assert detail["risk_level"] == "High"
    assert client.get(f"{path}/risks").json()[0]["source_interaction_ids"] == [
        str(item["id"]) for item in interactions
    ]
    assert client.get("/api/deals", params={"search": "ACME"}).json()[0]["id"] == deal["id"]
    assert client.get("/api/deals", params={"search": "Example"}).json() == []

    dashboard = client.get("/api/dashboard").json()
    assert dashboard["metrics"] == {
        "total_deals": 1, "pipeline_value": 1500000, "at_risk_deals": 1,
        "recent_activity": 2, "won_value": 0,
    }
    assert dashboard["pipeline"] == [{"stage": "Discovery", "count": 1, "value": 1500000}]
    assert dashboard["interactions"][0]["company_name"] == "Acme Technologies"


def test_bulk_import_creates_validated_deals_atomically(client):
    deals = [
        {**DEAL_INPUT, "company_name": "Acme"},
        {**DEAL_INPUT, "company_name": "Beta"},
    ]
    response = client.post("/api/deals/import", json={"deals": deals})
    assert response.status_code == 201, response.text
    assert [deal["company_name"] for deal in response.json()] == ["Acme", "Beta"]
    assert {deal["id"] for deal in client.get("/api/deals").json()} == {
        deal["id"] for deal in response.json()
    }

    invalid = client.post(
        "/api/deals/import",
        json={"deals": [deals[0], {**DEAL_INPUT, "company_name": " "}]},
    )
    assert invalid.status_code == 422
    assert {deal["company_name"] for deal in client.get("/api/deals").json()} == {
        "Acme",
        "Beta",
    }


def test_bulk_import_rejects_empty_and_over_limit_batches(client):
    assert client.post("/api/deals/import", json={"deals": []}).status_code == 422
    response = client.post(
        "/api/deals/import",
        json={"deals": [DEAL_INPUT for _ in range(501)]},
    )
    assert response.status_code == 422
    assert client.get("/api/deals").json() == []


def test_interaction_accepts_optional_occurrence_date(client):
    deal_id = post_deal(client)["id"]
    path = f"/api/deals/{deal_id}/interactions"
    stored = client.post(path, json={
        "type": "meeting", "content": "The buyer confirmed the agenda.",
        "date": "2026-12-17T10:00:00+05:30",
    })
    assert stored.status_code == 201, stored.text
    assert stored.json()["timestamp"] == "2026-12-17T04:30:00Z"
    assert client.get(path).json() == [stored.json()]
    assert client.post(path, json={"content": "Missing timezone", "date": "2026-12-17T10:00:00"}).status_code == 422


def test_edit_and_delete_deals_and_interactions(client):
    deal = post_deal(client)
    path = f"/api/deals/{deal['id']}"
    updated = client.patch(path, json={"company": "Acme Renamed", "value": 99000, "stage": "Negotiation"})
    assert updated.status_code == 200, updated.text
    assert updated.json()["company_name"] == "Acme Renamed"
    assert updated.json()["deal_value"] == 99000
    assert updated.json()["stage"] == "Negotiation"
    assert updated.json()["status"] == deal["status"]
    assert client.patch(path, json={"value": -5}).status_code == 422
    assert client.patch("/api/deals/999", json={"stage": "Won"}).status_code == 404

    created = post_note(client, deal["id"], "The buyer asked about security.")
    note_path = f"{path}/interactions/{created['id']}"
    edited = client.patch(note_path, json={"content": "The buyer approved the security plan.", "type": "call"})
    assert edited.status_code == 200, edited.text
    assert edited.json()["content"] == "The buyer approved the security plan."
    assert edited.json()["interaction_type"] == "call"
    assert client.patch(note_path, json={"content": "  "}).status_code == 422
    other = post_deal(client, company_name="Other")["id"]
    assert client.patch(f"/api/deals/{other}/interactions/{created['id']}", json={"title": "x"}).status_code == 404

    assert client.delete(note_path).status_code == 204
    assert client.delete(note_path).status_code == 404
    assert client.get(f"{path}/interactions").json() == []
    assert client.delete(path).status_code == 204
    assert client.get(path).status_code == 404
    assert [item["id"] for item in client.get("/api/deals").json()] == [other]


def test_risk_from_blocked_note_can_be_resolved_later(client):
    deal_id = post_deal(client)["id"]
    path = f"/api/deals/{deal_id}"
    post_note(client, deal_id, "Legal is blocked until the DPA is reviewed.")
    detail = client.get(path).json()
    assert detail["status"] == "Open"  # stored status untouched
    assert detail["risk_level"] == "Medium"
    assert detail["open_objections"] == 1
    post_note(client, deal_id, "Legal confirmed the DPA is resolved and approved.")
    detail = client.get(path).json()
    assert detail["open_objections"] == 0
    assert detail["risk_level"] == "Low"
    assert detail["status"] == "Open"
    assert detail["recorded_status"] == "Open"


def test_intelligence_endpoint_aggregates_portfolio(client):
    first = post_deal(client)["id"]
    second = post_deal(client, company_name="Beta Corp")["id"]
    post_note(client, first, "The buyer asked about security and has not approved the review.")
    post_note(client, first, "The buyer also raised concerns about compliance review timing.")
    post_note(client, second, "Their legal team raised concerns about data residency.")
    data = client.get("/api/intelligence").json()
    assert {deal["id"] for deal in data["deals"]} == {first, second}
    assert {signal["deal_id"] for signal in data["concerns"]} == {first, second}
    assert {signal["deal_id"] for signal in data["objections"]} == {first}
    assert len(data["interactions"]) == 3
    assert {item["company_name"] for item in data["interactions"]} == {"Acme", "Beta Corp"}
