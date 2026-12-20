from datetime import datetime, timezone
from fastapi import HTTPException
from fastapi.testclient import TestClient
import jwt
import pytest

from app.core.config import settings
from app.database.supabase import get_supabase_client
from app.main import app
from app.services import groq_service

TEST_JWT_SECRET = "test-only-jwt-secret-never-use-in-prod-32chars"


class FakeQuery:
    def __init__(self, store: dict, table_name: str):
        self.store = store
        self.table_name = table_name
        self.filters: list[tuple[str, object]] = []
        self.insert_payload: dict | None = None
        self.limit_n: int | None = None

    def select(self, *_args):
        return self

    def eq(self, col: str, val: object):
        self.filters.append((col, val))
        return self

    def is_(self, col: str, val: object):
        if val == "null":
            self.filters.append((col, None))
        return self

    def order(self, *_args, **_kwargs):
        return self

    def limit(self, n: int):
        self.limit_n = n
        return self

    def insert(self, payload: dict):
        self.insert_payload = payload
        return self

    def execute(self):
        rows = self.store[self.table_name]
        if self.insert_payload is not None:
            now = datetime.now(timezone.utc).isoformat()
            new_row = {
                "id": f"{self.table_name}-{len(rows) + 1}",
                "created_at": now,
                "updated_at": now,
                **self.insert_payload,
            }
            rows.append(new_row)
            return type("Res", (), {"data": [new_row]})()

        matched = [
            r for r in rows if all(r.get(k) == v for k, v in self.filters)
        ]
        if self.limit_n is not None:
            matched = matched[: self.limit_n]
        return type("Res", (), {"data": matched})()


class FakeSupabaseClient:
    def __init__(self):
        self.store: dict[str, list[dict]] = {
            "conversations": [],
            "messages": [],
            "workout_plans": [],
            "workout_plan_exercises": [],
            "nutrition_plans": [],
            "body_measurements": [],
            "entitlements": [],
            "user_roles": [],
            "ai_usage_logs": [],
            "engine_traces": [],
            "audit_logs": [],
            "feature_flags": [],
        }

    def table(self, name: str):
        return FakeQuery(self.store, name)


def make_token(user_id: str, tier: str = "free") -> str:
    import time
    return jwt.encode(
        {
            "sub": user_id,
            "aud": "authenticated",
            "exp": int(time.time()) + 3600,
            "app_metadata": {"subscription_tier": tier},
        },
        TEST_JWT_SECRET,
        algorithm="HS256",
    )


@pytest.fixture()
def client(monkeypatch):
    monkeypatch.setattr(settings, "supabase_url", "")
    monkeypatch.setattr(settings, "supabase_jwt_secret", TEST_JWT_SECRET)
    monkeypatch.setattr(settings, "groq_api_key", "test-groq-key")
    monkeypatch.setattr(settings, "companion_daily_quota", 30)
    monkeypatch.setattr(settings, "companion_rate_limit_per_minute", 8)
    groq_service._quota_store.clear()

    fake_db = FakeSupabaseClient()
    app.dependency_overrides[get_supabase_client] = lambda: fake_db
    with TestClient(app) as tc:
        yield tc, fake_db
    app.dependency_overrides.clear()


def test_health_endpoint(client):
    tc, _ = client
    res = tc.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_auth_failures(client):
    tc, _ = client
    assert tc.get("/api/v1/companion/conversations").status_code == 401
    assert (
        tc.get(
            "/api/v1/companion/conversations",
            headers={"Authorization": "Bearer invalid.token.here"},
        ).status_code
        == 401
    )


def test_invalid_input_rejected(client):
    tc, _ = client
    token = make_token("user-1")
    res_empty = tc.post(
        "/api/v1/companion/chat",
        headers={"Authorization": f"Bearer {token}"},
        json={"message": ""},
    )
    assert res_empty.status_code == 422

    res_long = tc.post(
        "/api/v1/companion/chat",
        headers={"Authorization": f"Bearer {token}"},
        json={"message": "x" * 501},
    )
    assert res_long.status_code == 422


def test_read_only_permission_enforcement_and_persistence(client):
    tc, fake_db = client
    token = make_token("user-1", tier="free")
    res = tc.post(
        "/api/v1/companion/chat",
        headers={"Authorization": f"Bearer {token}"},
        json={"message": "Generate a new workout plan for me"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["blocked_by_permission"] is True
    assert "Free tier" in data["assistant_message"]["content"]
    assert len(fake_db.store["conversations"]) == 1
    assert len(fake_db.store["messages"]) == 2


def test_conversation_ownership_and_user_isolation(client):
    tc, _ = client
    token_a = make_token("user-a")
    token_b = make_token("user-b")

    created = tc.post(
        "/api/v1/companion/conversations",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"title": "User A Chat"},
    ).json()

    forbidden = tc.get(
        f"/api/v1/companion/conversations/{created['id']}/messages",
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert forbidden.status_code == 404


def test_groq_provider_error_handled(client, monkeypatch):
    tc, _ = client
    token = make_token("user-1")

    def fail_groq(*_args, **_kwargs):
        raise HTTPException(status_code=502, detail="AI provider error.")

    monkeypatch.setattr(
        "app.api.routes.companion.generate_groq_reply", fail_groq
    )
    res = tc.post(
        "/api/v1/companion/chat",
        headers={"Authorization": f"Bearer {token}"},
        json={"message": "Explain my current workout plan"},
    )
    assert res.status_code == 502


def test_rate_limiting_enforced(client, monkeypatch):
    tc, _ = client
    monkeypatch.setattr(settings, "companion_rate_limit_per_minute", 2)
    token = make_token("user-rate")

    for _ in range(2):
        r = tc.post(
            "/api/v1/companion/chat",
            headers={"Authorization": f"Bearer {token}"},
            json={"message": "Generate a new workout plan"},
        )
        assert r.status_code == 200

    blocked = tc.post(
        "/api/v1/companion/chat",
        headers={"Authorization": f"Bearer {token}"},
        json={"message": "Generate a new workout plan"},
    )
    assert blocked.status_code == 429


def test_api_topic_guardrail_blocks_math_and_offtopic(client):
    tc, _ = client
    token = make_token("user-guard")
    res = tc.post(
        "/api/v1/companion/chat",
        headers={"Authorization": f"Bearer {token}"},
        json={"message": "what is 3 + 2"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["blocked_by_permission"] is True
    assert data["model"] == "api-topic-guard"


def test_clean_ai_output_strips_markdown():
    from app.services.groq_service import clean_ai_output

    dirty = "## Workout Plan\n**Push-Ups**: *3 sets* of 10\n* Rest 60s"
    cleaned = clean_ai_output(dirty)
    assert "**" not in cleaned
    assert "#" not in cleaned
    assert "*" not in cleaned
    assert "Push-Ups: 3 sets of 10" in cleaned
