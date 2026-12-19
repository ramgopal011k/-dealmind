from fastapi.testclient import TestClient

from app.main import create_app
from conftest import post_deal


def test_create_and_list_tasks_ordered_by_due_date_then_id(client):
    first = client.post(
        "/api/tasks", json={"title": "Later task", "due_date": "2027-01-20"}
    )
    second = client.post(
        "/api/tasks",
        json={"title": "Earlier task", "description": "Review proposal", "due_date": "2027-01-10"},
    )
    same_date = client.post(
        "/api/tasks", json={"title": "Another earlier task", "due_date": "2027-01-10"}
    )
    no_due_date = client.post("/api/tasks", json={"title": "Unscheduled"})

    assert [response.status_code for response in (first, second, same_date, no_due_date)] == [
        201,
        201,
        201,
        201,
    ]
    assert second.json()["description"] == "Review proposal"
    assert second.json()["status"] == "open"
    assert second.json()["created_at"]
    tasks = client.get("/api/tasks")
    assert tasks.status_code == 200
    assert [task["id"] for task in tasks.json()] == [
        second.json()["id"],
        same_date.json()["id"],
        first.json()["id"],
        no_due_date.json()["id"],
    ]


def test_tasks_persist_across_app_startup(settings):
    with TestClient(create_app(settings)) as client:
        created = client.post(
            "/api/tasks", json={"title": "Persist follow-up", "due_date": "2027-01-20"}
        ).json()

    with TestClient(create_app(settings)) as client:
        assert client.get("/api/tasks").json() == [created]


def test_patch_task_status_and_due_date(client):
    task = client.post(
        "/api/tasks", json={"title": "Send follow-up", "due_date": "2027-01-20"}
    ).json()

    updated = client.patch(
        f"/api/tasks/{task['id']}", json={"status": "done", "due_date": "2027-01-22"}
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["status"] == "done"
    assert updated.json()["due_date"] == "2027-01-22"

    cleared = client.patch(f"/api/tasks/{task['id']}", json={"due_date": None})
    assert cleared.status_code == 200, cleared.text
    assert cleared.json()["due_date"] is None


def test_task_rejects_unknown_deal_on_create_and_patch(client):
    assert client.post(
        "/api/tasks", json={"title": "Invalid link", "deal_id": 999}
    ).status_code == 404

    task = client.post("/api/tasks", json={"title": "Follow up"}).json()
    assert client.patch(f"/api/tasks/{task['id']}", json={"deal_id": 999}).status_code == 404
    assert client.patch(f"/api/tasks/{task['id']}", json={"deal_id": None}).status_code == 200


def test_delete_task(client):
    task = client.post("/api/tasks", json={"title": "Remove me"}).json()

    assert client.delete(f"/api/tasks/{task['id']}").status_code == 204
    assert client.delete(f"/api/tasks/{task['id']}").status_code == 404
    assert client.get("/api/tasks").json() == []


def test_deleting_deal_preserves_linked_tasks_as_unassigned(client):
    deal = post_deal(client)
    task = client.post(
        "/api/tasks", json={"title": "Keep this task", "deal_id": deal["id"]}
    ).json()

    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    remaining = client.get("/api/tasks").json()
    assert len(remaining) == 1
    assert remaining[0]["id"] == task["id"]
    assert remaining[0]["deal_id"] is None
