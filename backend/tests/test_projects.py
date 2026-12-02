from app.core.config import settings


def test_project_with_tasks_and_goal_link(client, token_headers):
    goal = client.post(
        f"{settings.API_V1_STR}/goals",
        headers=token_headers,
        json={"title": "Build the foundation", "status": "active"},
    ).json()

    created = client.post(
        f"{settings.API_V1_STR}/projects",
        headers=token_headers,
        json={
            "title": "Ship the Personal OS foundation",
            "status": "active",
            "goal_ids": [goal["id"]],
        },
    )
    assert created.status_code == 201, created.text
    project = created.json()
    assert project["goal_ids"] == [goal["id"]]

    for title in ("Backend", "Frontend"):
        task = client.post(
            f"{settings.API_V1_STR}/projects/{project['id']}/tasks",
            headers=token_headers,
            json={"title": title},
        )
        assert task.status_code == 201

    detail = client.get(
        f"{settings.API_V1_STR}/projects/{project['id']}", headers=token_headers
    ).json()
    assert len(detail["tasks"]) == 2

    client.patch(
        f"{settings.API_V1_STR}/tasks/{detail['tasks'][0]['id']}",
        headers=token_headers,
        json={"status": "done"},
    )
    listed = client.get(f"{settings.API_V1_STR}/projects", headers=token_headers).json()
    row = next(item for item in listed["data"] if item["id"] == project["id"])
    assert row["task_count"] == 2
    assert row["tasks_done"] == 1
