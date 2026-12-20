import time
from datetime import datetime, timezone
from fastapi.testclient import TestClient
import jwt
import pytest

from app.core.config import settings
from app.database.supabase import get_supabase_client
from app.main import app
from app.services.nutrition_engine import optimise_nutrition_plan
from app.services.workout_engine import generate_workout_plan

TEST_JWT_SECRET = "test-only-jwt-secret-never-use-in-prod-32chars"


class FakeQuery:
    def __init__(self, store: dict, table_name: str):
        self.store = store
        self.table_name = table_name
        self.filters: list[tuple[str, object]] = []
        self.insert_payload: dict | None = None
        self.update_payload: dict | None = None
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

    def upsert(self, payload: dict):
        self.insert_payload = payload
        return self

    def update(self, payload: dict):
        self.update_payload = payload
        return self

    def delete(self):
        self.delete_mode = True
        return self

    def execute(self):
        rows = self.store.setdefault(self.table_name, [])
        if getattr(self, "delete_mode", False):
            remaining = [r for r in rows if not all(r.get(k) == v for k, v in self.filters)]
            self.store[self.table_name] = remaining
            return type("Res", (), {"data": []})()
        if self.update_payload is not None:
            for r in rows:
                if all(r.get(k) == v for k, v in self.filters):
                    r.update(self.update_payload)
            return type("Res", (), {"data": []})()
        if self.insert_payload is not None:
            now = datetime.now(timezone.utc).isoformat()
            new_row = {
                "id": f"{self.table_name}-{len(rows) + 1}",
                "created_at": now,
                **self.insert_payload,
            }
            rows.append(new_row)
            return type("Res", (), {"data": [new_row]})()
        matched = [r for r in rows if all(r.get(k) == v for k, v in self.filters)]
        if self.limit_n is not None:
            matched = matched[: self.limit_n]
        return type("Res", (), {"data": matched})()


class FakeDB:
    def __init__(self):
        self.store: dict[str, list[dict]] = {}

    def table(self, name: str):
        return FakeQuery(self.store, name)


def make_token(user_id: str) -> str:
    return jwt.encode(
        {"sub": user_id, "aud": "authenticated", "exp": int(time.time()) + 3600},
        TEST_JWT_SECRET,
        algorithm="HS256",
    )


def sample_onboarding() -> dict:
    return {
        "age": 24,
        "height_cm": 175,
        "weight_kg": 72,
        "country_code": "IN",
        "fitness_goal": "hypertrophy",
        "experience_level": "beginner",
        "training_days_per_week": 3,
        "session_duration_min": 45,
        "training_location": "home",
        "available_equipment": ["bodyweight"],
        "physical_limitations": ["lower-back sensitivity"],
        "dietary_preference": "vegetarian",
        "dietary_restrictions": ["nut-free"],
        "food_dislikes": [],
        "daily_budget_inr": 400,
    }


def test_workout_engine_respects_equipment_and_limitations():
    res = generate_workout_plan(
        fitness_goal="hypertrophy",
        experience_level="beginner",
        training_days_per_week=3,
        session_duration_min=45,
        available_equipment=["bodyweight"],
        physical_limitations=["lower-back sensitivity"],
    )
    exercises = res["plan"]["exercises"]
    assert len(exercises) > 0
    for ex in exercises:
        assert ex["exercise_id"] not in ("incline-dumbbell-press", "gym-leg-press", "backpack-row")
    assert len(res["trace"]["rejected"]) > 0


def test_ortools_nutrition_optimiser_respects_diet_and_restrictions():
    res = optimise_nutrition_plan(
        age=24,
        height_cm=175,
        weight_kg=72,
        training_days_per_week=3,
        fitness_goal="hypertrophy",
        dietary_preference="vegetarian",
        dietary_restrictions=["nut-free"],
        food_dislikes=[],
        daily_budget_inr=450,
    )
    assert res["plan"]["solver_used"] == "Google OR-Tools GLOP"
    assert res["trace"]["solver_status"] in ("OPTIMAL", "FEASIBLE")
    item_ids = [
        item["food_id"]
        for meal in res["plan"]["meals"]
        for item in meal["items"]
    ]
    assert "chicken-breast-cooked" not in item_ids
    assert "peanuts-roasted" not in item_ids
    assert res["plan"]["planned_calories_kcal"] > 1000


def test_entitlements_and_admin_rbac_separation(monkeypatch):
    monkeypatch.setattr(settings, "supabase_url", "")
    monkeypatch.setattr(settings, "supabase_jwt_secret", TEST_JWT_SECRET)
    fake_db = FakeDB()
    app.dependency_overrides[get_supabase_client] = lambda: fake_db

    try:
        with TestClient(app) as tc:
            free_tok = make_token("free-user")
            pro_tok = make_token("pro-user")
            admin_tok = make_token("admin-user")

            # Seed Pro entitlement ONLY (no admin role)
            fake_db.store["entitlements"] = [
                {
                    "id": "ent-1",
                    "user_id": "pro-user",
                    "tier": "pro",
                    "source": "admin_granted",
                    "expires_at": None,
                    "revoked_at": None,
                }
            ]
            # Seed admin role ONLY
            fake_db.store["user_roles"] = [
                {"user_id": "admin-user", "role": "admin"}
            ]

            # Free user can complete initial onboarding
            assert (
                tc.post(
                    "/api/v1/onboarding",
                    headers={"Authorization": f"Bearer {free_tok}"},
                    json=sample_onboarding(),
                ).status_code
                == 200
            )

            # Free user CANNOT regenerate plans (403)
            assert (
                tc.post(
                    "/api/v1/plans/regenerate",
                    headers={"Authorization": f"Bearer {free_tok}"},
                    json=sample_onboarding(),
                ).status_code
                == 403
            )

            # Pro user CAN regenerate plans (200)
            assert (
                tc.post(
                    "/api/v1/plans/regenerate",
                    headers={"Authorization": f"Bearer {pro_tok}"},
                    json=sample_onboarding(),
                ).status_code
                == 200
            )

            # Pro user is NOT automatically admin (403)
            assert (
                tc.get(
                    "/api/v1/admin/overview",
                    headers={"Authorization": f"Bearer {pro_tok}"},
                ).status_code
                == 403
            )

            # Admin CAN access admin overview (200)
            assert (
                tc.get(
                    "/api/v1/admin/overview",
                    headers={"Authorization": f"Bearer {admin_tok}"},
                ).status_code
                == 200
            )
    finally:
        app.dependency_overrides.clear()


def test_onboarding_persistence_failure_preserves_existing_active_plans(monkeypatch):
    monkeypatch.setattr(settings, "supabase_url", "")
    monkeypatch.setattr(settings, "supabase_jwt_secret", TEST_JWT_SECRET)

    class FailingNutritionDB(FakeDB):
        def table(self, name: str):
            query = super().table(name)
            if name == "nutrition_plans":
                orig_execute = query.execute

                def failing_execute():
                    if query.insert_payload is not None:
                        raise RuntimeError("Simulated nutrition insert failure")
                    return orig_execute()

                query.execute = failing_execute
            return query

    fake_db = FailingNutritionDB()
    fake_db.store["entitlements"] = [
        {
            "id": "ent-pro",
            "user_id": "regen-user",
            "tier": "pro",
            "source": "admin_granted",
            "expires_at": None,
            "revoked_at": None,
        }
    ]
    fake_db.store["workout_plans"] = [
        {"id": "old-wp-1", "user_id": "regen-user", "status": "active", "name": "Old Workout"}
    ]
    fake_db.store["nutrition_plans"] = [
        {"id": "old-np-1", "user_id": "regen-user", "status": "active", "plan_name": "Old Nutrition"}
    ]

    app.dependency_overrides[get_supabase_client] = lambda: fake_db
    try:
        with TestClient(app, raise_server_exceptions=False) as tc:
            tok = make_token("regen-user")
            res = tc.post(
                "/api/v1/plans/regenerate",
                headers={"Authorization": f"Bearer {tok}"},
                json=sample_onboarding(),
            )
            assert res.status_code == 500

        # Old active plans MUST remain active and untouched
        active_wps = [w for w in fake_db.store["workout_plans"] if w["status"] == "active"]
        active_nps = [n for n in fake_db.store["nutrition_plans"] if n["status"] == "active"]
        assert len(active_wps) == 1 and active_wps[0]["id"] == "old-wp-1"
        assert len(active_nps) == 1 and active_nps[0]["id"] == "old-np-1"
        # Rolled-back partial workout exercises must be cleaned up
        assert len(fake_db.store.get("workout_plan_exercises", [])) == 0
    finally:
        app.dependency_overrides.clear()
