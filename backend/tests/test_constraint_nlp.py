import time
from datetime import datetime, timezone

import jwt
from fastapi.testclient import TestClient

from app.core.config import settings
from app.database.supabase import get_supabase_client
from app.main import app
from app.services.constraint_nlp import parse_natural_language_constraints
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

    def execute(self):
        rows = self.store.setdefault(self.table_name, [])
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

    def rpc(self, fn_name: str, params: dict):
        store = self.store

        class RpcExec:
            def execute(self_inner):
                if fn_name != "persist_onboarding_and_plans":
                    raise RuntimeError(f"Unknown RPC: {fn_name}")
                import copy

                snapshot = copy.deepcopy(store)
                try:
                    uid = params["p_user_id"]
                    now = datetime.now(timezone.utc).isoformat()
                    store.setdefault("profiles", []).append(
                        {"user_id": uid, **params["p_profile"]}
                    )
                    store.setdefault("onboarding_responses", []).append(
                        {"user_id": uid, **params["p_onboarding"]}
                    )
                    for row in store.setdefault("workout_plans", []):
                        if row.get("user_id") == uid and row.get("status") == "active":
                            row["status"] = "archived"
                    for row in store.setdefault("nutrition_plans", []):
                        if row.get("user_id") == uid and row.get("status") == "active":
                            row["status"] = "archived"
                    wp_id = f"wp-{len(store['workout_plans']) + 1}"
                    store["workout_plans"].append(
                        {"id": wp_id, "user_id": uid, "status": "active", "created_at": now, **params["p_workout_plan"]}
                    )
                    for ex in params["p_workout_exercises"]:
                        store.setdefault("workout_plan_exercises", []).append(
                            {"plan_id": wp_id, "user_id": uid, **ex}
                        )
                    np_id = f"np-{len(store['nutrition_plans']) + 1}"
                    store["nutrition_plans"].append(
                        {"id": np_id, "user_id": uid, "status": "active", "created_at": now, **params["p_nutrition_plan"]}
                    )
                    return type("Res", (), {"data": {"workout_plan_id": wp_id, "nutrition_plan_id": np_id}})()
                except Exception:
                    store.clear()
                    store.update(snapshot)
                    raise

        return RpcExec()


def make_token(user_id: str) -> str:
    return jwt.encode(
        {"sub": user_id, "aud": "authenticated", "exp": int(time.time()) + 3600},
        TEST_JWT_SECRET,
        algorithm="HS256",
    )


def test_lactose_intolerance_excludes_all_dairy():
    parsed = parse_natural_language_constraints(
        nutrition_notes="I am lactose intolerant and can't digest milk products.",
        use_llm=False,
    )
    assert "dairy-free" in parsed.dietary_restrictions
    assert "paneer-low-fat" in parsed.excluded_food_ids
    assert "greek-yogurt-0" in parsed.excluded_food_ids

    res = optimise_nutrition_plan(
        age=24,
        height_cm=175,
        weight_kg=72,
        training_days_per_week=3,
        fitness_goal="hypertrophy",
        dietary_preference="vegetarian",
        dietary_restrictions=parsed.dietary_restrictions,
        food_dislikes=[],
        daily_budget_inr=450,
        excluded_food_ids=parsed.excluded_food_ids,
        applied_constraint_notes=parsed.applied_summary,
    )
    item_ids = [
        item["food_id"]
        for meal in res["plan"]["meals"]
        for item in meal["items"]
    ]
    assert "paneer-low-fat" not in item_ids
    assert "greek-yogurt-0" not in item_ids
    assert len(item_ids) > 0
    assert res["trace"]["solver_status"] in ("OPTIMAL", "FEASIBLE")


def test_ankle_and_knee_issues_select_safe_exercises():
    parsed = parse_natural_language_constraints(
        training_notes="I sprained my ankle recently and have a weak knee.",
        use_llm=False,
    )
    assert "ankle-heavy" in parsed.limitation_tags
    assert "knee-heavy" in parsed.limitation_tags

    res = generate_workout_plan(
        fitness_goal="hypertrophy",
        experience_level="beginner",
        training_days_per_week=3,
        session_duration_min=45,
        available_equipment=["bodyweight"],
        physical_limitations=[],
        extra_limitation_tags=parsed.limitation_tags,
        excluded_exercise_ids=parsed.excluded_exercise_ids,
        applied_constraint_notes=parsed.applied_summary,
    )
    ex_ids = {e["exercise_id"] for e in res["plan"]["exercises"]}
    assert "bodyweight-squat" not in ex_ids
    assert "reverse-lunge" not in ex_ids
    assert "goblet-squat" not in ex_ids
    # Safe alternatives MUST still populate the workout
    assert "glute-bridge" in ex_ids
    assert "seated-leg-extension-isometric" in ex_ids
    assert len(ex_ids) >= 4


def test_wrist_pain_excludes_floor_pushups_and_uses_safe_press():
    parsed = parse_natural_language_constraints(
        training_notes="My wrist hurts badly during floor push ups.",
        use_llm=False,
    )
    assert "wrist-heavy" in parsed.limitation_tags

    res = generate_workout_plan(
        fitness_goal="hypertrophy",
        experience_level="beginner",
        training_days_per_week=3,
        session_duration_min=45,
        available_equipment=["bodyweight", "dumbbells"],
        physical_limitations=[],
        extra_limitation_tags=parsed.limitation_tags,
        excluded_exercise_ids=parsed.excluded_exercise_ids,
    )
    ex_ids = {e["exercise_id"] for e in res["plan"]["exercises"]}
    assert "push-up" not in ex_ids
    assert "pike-push-up" not in ex_ids
    # Should still include a wrist-safe horizontal push!
    assert "dumbbell-floor-press" in ex_ids or "incline-dumbbell-press" in ex_ids or "wall-push-up" in ex_ids


def test_negation_and_contrast_clauses_do_not_over_exclude():
    parsed = parse_natural_language_constraints(
        training_notes="I have lower back pain but no knee or ankle issues.",
        nutrition_notes="I am not lactose intolerant and have no problem with paneer, but I can't eat soya.",
        use_llm=False,
    )
    assert "lower-back-heavy" in parsed.limitation_tags
    assert "knee-heavy" not in parsed.limitation_tags
    assert "ankle-heavy" not in parsed.limitation_tags
    assert "dairy-free" not in parsed.dietary_restrictions
    assert "paneer-low-fat" not in parsed.excluded_food_ids
    assert "soya-chunks-dry" in parsed.excluded_food_ids


def test_soy_gluten_and_diabetic_notes_exclude_matching_foods():
    parsed = parse_natural_language_constraints(
        nutrition_notes="I have celiac disease (no gluten), thyroid issue so no soya, and I am prediabetic.",
        use_llm=False,
    )
    assert "gluten-free" in parsed.dietary_restrictions
    assert "roti-wheat" in parsed.excluded_food_ids
    assert "rolled-oats" in parsed.excluded_food_ids
    assert "soya-chunks-dry" in parsed.excluded_food_ids
    assert "tofu-firm" in parsed.excluded_food_ids
    assert "banana-raw" in parsed.excluded_food_ids

    res = optimise_nutrition_plan(
        age=28,
        height_cm=172,
        weight_kg=76,
        training_days_per_week=4,
        fitness_goal="fat-loss",
        dietary_preference="omnivore",
        dietary_restrictions=parsed.dietary_restrictions,
        food_dislikes=[],
        daily_budget_inr=500,
        excluded_food_ids=parsed.excluded_food_ids,
    )
    item_ids = {
        item["food_id"]
        for meal in res["plan"]["meals"]
        for item in meal["items"]
    }
    assert item_ids.isdisjoint({"roti-wheat", "rolled-oats", "soya-chunks-dry", "tofu-firm", "banana-raw"})
    assert len(item_ids) > 0


def test_onboarding_endpoint_persists_and_applies_natural_language_notes(monkeypatch):
    monkeypatch.setattr(settings, "supabase_url", "")
    monkeypatch.setattr(settings, "supabase_jwt_secret", TEST_JWT_SECRET)
    monkeypatch.setattr(settings, "groq_api_key", "")
    fake_db = FakeDB()
    app.dependency_overrides[get_supabase_client] = lambda: fake_db

    try:
        with TestClient(app) as tc:
            tok = make_token("nlp-user-1")
            payload = {
                "age": 25,
                "height_cm": 176,
                "weight_kg": 74,
                "country_code": "IN",
                "fitness_goal": "hypertrophy",
                "experience_level": "beginner",
                "training_days_per_week": 3,
                "session_duration_min": 45,
                "training_location": "home",
                "available_equipment": ["bodyweight"],
                "physical_limitations": [],
                "training_notes": "I have an ankle injury so no squats please.",
                "dietary_preference": "vegetarian",
                "dietary_restrictions": [],
                "food_likes": [],
                "food_dislikes": [],
                "nutrition_notes": "I am lactose intolerant and avoid peanuts.",
                "daily_budget_inr": 450,
            }
            resp = tc.post(
                "/api/v1/onboarding",
                headers={"Authorization": f"Bearer {tok}"},
                json=payload,
            )
            assert resp.status_code == 200, resp.text
            data = resp.json()

            # Check workout plan respects ankle constraint
            ex_ids = {e["exercise_id"] for e in data["workout_plan"]["exercises"]}
            assert "bodyweight-squat" not in ex_ids
            assert "reverse-lunge" not in ex_ids
            assert "glute-bridge" in ex_ids

            # Check nutrition plan respects lactose intolerance & peanut avoidance
            food_ids = {
                item["food_id"]
                for meal in data["nutrition_plan"]["meals"]
                for item in meal["items"]
            }
            assert "paneer-low-fat" not in food_ids
            assert "greek-yogurt-0" not in food_ids
            assert "peanuts-roasted" not in food_ids

            # Check applied summary returned cleanly to UI
            applied = data["parsed_constraints"]["applied_summary"]
            assert any("Ankle" in s for s in applied)
            assert any("Dairy-free" in s for s in applied)
            assert any("Nut-free" in s for s in applied)

            # Check onboarding row saved notes inside existing equipment_details JSONB column
            saved_ob = fake_db.store["onboarding_responses"][0]
            assert "training_notes" not in saved_ob  # no unknown top-level SQL column!
            assert "nutrition_notes" not in saved_ob
            assert saved_ob["equipment_details"]["training_notes"] == payload["training_notes"]
            assert saved_ob["equipment_details"]["nutrition_notes"] == payload["nutrition_notes"]
            assert "dairy-free" in saved_ob["dietary_restrictions"]
            assert "nut-free" in saved_ob["dietary_restrictions"]
    finally:
        app.dependency_overrides.clear()
