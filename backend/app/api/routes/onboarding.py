from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from supabase import Client

from app.core.security import AuthenticatedUser, get_current_user
from app.database.supabase import get_supabase_client
from app.services.audit_service import log_audit_event, log_engine_trace
from app.services.constraint_nlp import parse_natural_language_constraints
from app.services.entitlement_service import get_active_entitlement, get_user_role
from app.services.nutrition_engine import optimise_nutrition_plan
from app.services.workout_engine import EXERCISE_CATALOG, generate_workout_plan

router = APIRouter()
_EXERCISE_BY_ID = {ex.id: ex for ex in EXERCISE_CATALOG}


class OnboardingRequest(BaseModel):
    age: int = Field(ge=13, le=120)
    height_cm: float = Field(ge=100, le=250)
    weight_kg: float = Field(ge=25, le=350)
    country_code: str = Field(default="IN", min_length=2, max_length=4)
    region: str | None = None
    fitness_goal: Literal[
        "hypertrophy", "fat-loss", "strength", "general-fitness", "stamina", "recomposition"
    ]
    experience_level: Literal["beginner", "intermediate", "advanced"]
    training_days_per_week: int = Field(ge=2, le=6)
    session_duration_min: int = Field(ge=20, le=120)
    training_location: Literal["home", "gym", "mixed"]
    available_equipment: list[str] = Field(default_factory=lambda: ["bodyweight"])
    equipment_details: dict = Field(default_factory=dict)
    physical_limitations: list[str] = Field(default_factory=list)
    dietary_preference: Literal[
        "omnivore", "vegetarian", "vegan", "eggetarian", "pescatarian"
    ]
    dietary_restrictions: list[str] = Field(default_factory=list)
    food_likes: list[str] = Field(default_factory=list)
    food_dislikes: list[str] = Field(default_factory=list)
    daily_budget_inr: float = Field(ge=50, le=10000)
    training_notes: str | None = Field(default=None, max_length=1000)
    nutrition_notes: str | None = Field(default=None, max_length=1000)


@router.get("/api/v1/plans/current", tags=["Plans"])
async def get_current_plans(
    user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
) -> dict:
    """
    Returns the authenticated user's onboarding status and active workout & nutrition plans.
    Never returns sample/demo plans for authenticated users.
    """
    entitlement = get_active_entitlement(db, user.user_id)

    onboarding_res = (
        db.table("onboarding_responses")
        .select("*")
        .eq("user_id", user.user_id)
        .limit(1)
        .execute()
    )
    has_onboarding = bool(onboarding_res.data)

    wp_res = (
        db.table("workout_plans")
        .select("*")
        .eq("user_id", user.user_id)
        .eq("status", "active")
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    workout_plan = wp_res.data[0] if wp_res.data else None
    workout_exercises: list[dict] = []
    if workout_plan:
        ex_res = (
            db.table("workout_plan_exercises")
            .select("*")
            .eq("plan_id", workout_plan["id"])
            .eq("user_id", user.user_id)
            .order("exercise_order", desc=False)
            .execute()
        )
        for row in ex_res.data or []:
            spec = _EXERCISE_BY_ID.get(row.get("exercise_id", ""))
            if spec:
                workout_exercises.append(
                    {
                        **row,
                        "exercise_name": spec.name,
                        "movement_pattern": spec.pattern,
                        "primary_muscles": list(spec.primary_muscles),
                        "secondary_muscles": list(spec.secondary_muscles),
                        "equipment": list(spec.equipment),
                        "difficulty": spec.difficulty,
                        "instructions": list(spec.instructions),
                        "form_cues": list(spec.form_cues),
                    }
                )
            else:
                workout_exercises.append(row)

    np_res = (
        db.table("nutrition_plans")
        .select("*")
        .eq("user_id", user.user_id)
        .eq("status", "active")
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    nutrition_plan = np_res.data[0] if np_res.data else None

    return {
        "has_onboarding": has_onboarding,
        "onboarding": onboarding_res.data[0] if onboarding_res.data else None,
        "entitlement": {
            "tier": entitlement.tier,
            "source": entitlement.source,
            "can_regenerate_plans": entitlement.can_regenerate_plans,
        },
        "workout_plan": workout_plan,
        "workout_exercises": workout_exercises,
        "nutrition_plan": nutrition_plan,
    }


@router.get("/api/v1/account/me", tags=["Account"])
async def get_account_me(
    user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
) -> dict:
    entitlement = get_active_entitlement(db, user.user_id)
    role = get_user_role(db, user.user_id)
    return {
        "user_id": user.user_id,
        "email": user.email,
        "role": role,
        "entitlement": {
            "tier": entitlement.tier,
            "source": entitlement.source,
            "expires_at": entitlement.expires_at,
            "can_regenerate_plans": entitlement.can_regenerate_plans,
        },
    }


def _run_and_persist_plans(
    db: Client, user_id: str, body: OnboardingRequest
) -> dict:
    parsed = parse_natural_language_constraints(
        training_notes=body.training_notes,
        nutrition_notes=body.nutrition_notes,
    )

    merged_restrictions = sorted(
        set(r.lower().strip() for r in body.dietary_restrictions if r.strip())
        | set(parsed.dietary_restrictions)
    )
    merged_likes = list(
        dict.fromkeys(
            [l.strip() for l in body.food_likes if l.strip()]
            + parsed.preferred_food_keywords
        )
    )

    workout_result = generate_workout_plan(
        fitness_goal=body.fitness_goal,
        experience_level=body.experience_level,
        training_days_per_week=body.training_days_per_week,
        session_duration_min=body.session_duration_min,
        available_equipment=body.available_equipment,
        physical_limitations=body.physical_limitations,
        extra_limitation_tags=parsed.limitation_tags,
        excluded_exercise_ids=parsed.excluded_exercise_ids,
        applied_constraint_notes=parsed.applied_summary,
    )
    nutrition_result = optimise_nutrition_plan(
        age=body.age,
        height_cm=body.height_cm,
        weight_kg=body.weight_kg,
        training_days_per_week=body.training_days_per_week,
        fitness_goal=body.fitness_goal,
        dietary_preference=body.dietary_preference,
        dietary_restrictions=merged_restrictions,
        food_dislikes=body.food_dislikes,
        daily_budget_inr=body.daily_budget_inr,
        food_likes=merged_likes,
        excluded_food_ids=parsed.excluded_food_ids,
        applied_constraint_notes=parsed.applied_summary,
    )

    log_engine_trace(db, user_id, "workout", workout_result["trace"])
    log_engine_trace(db, user_id, "nutrition", nutrition_result["trace"])

    w_plan = workout_result["plan"]
    n_plan = nutrition_result["plan"]

    # Snapshot previously active plan IDs WITHOUT archiving yet so a failure
    # mid-insert never leaves the user without an active plan.
    old_wp_res = (
        db.table("workout_plans")
        .select("id")
        .eq("user_id", user_id)
        .eq("status", "active")
        .execute()
    )
    old_np_res = (
        db.table("nutrition_plans")
        .select("id")
        .eq("user_id", user_id)
        .eq("status", "active")
        .execute()
    )
    old_wp_ids = [row["id"] for row in (old_wp_res.data or []) if row.get("id")]
    old_np_ids = [row["id"] for row in (old_np_res.data or []) if row.get("id")]

    new_wp_id: str | None = None
    new_np_id: str | None = None

    try:
        wp_res = db.table("workout_plans").insert(
            {
                "user_id": user_id,
                "name": w_plan["name"],
                "goal": w_plan["goal"],
                "split": w_plan["split"],
                "weekly_frequency": w_plan["weekly_frequency"],
                "session_duration_min": w_plan["session_duration_min"],
                "status": "active",
                "schedule": w_plan["schedule"],
            }
        ).execute()
        if not wp_res.data or not wp_res.data[0].get("id"):
            raise RuntimeError("Workout plan insert did not return an ID.")
        new_wp_id = wp_res.data[0]["id"]

        for ex in w_plan["exercises"]:
            db.table("workout_plan_exercises").insert(
                {
                    "plan_id": new_wp_id,
                    "user_id": user_id,
                    "day_label": ex["day_label"],
                    "workout_name": ex["workout_name"],
                    "exercise_id": ex["exercise_id"],
                    "exercise_order": ex["exercise_order"],
                    "sets": ex["sets"],
                    "rep_range": ex["rep_range"],
                    "rest_seconds": ex["rest_seconds"],
                    "selection_reason": ex["selection_reason"],
                }
            ).execute()

        np_res = db.table("nutrition_plans").insert(
            {
                "user_id": user_id,
                "plan_name": n_plan["plan_name"],
                "daily_calorie_target": n_plan["daily_calorie_target"],
                "daily_protein_target": n_plan["daily_protein_target"],
                "daily_budget_inr": n_plan["daily_budget_inr"],
                "daily_estimated_cost_inr": n_plan["daily_estimated_cost_inr"],
                "weekly_estimated_cost_inr": n_plan["weekly_estimated_cost_inr"],
                "is_within_budget": n_plan["is_within_budget"],
                "solver_used": n_plan["solver_used"],
                "dietary_preference": n_plan["dietary_preference"],
                "restrictions": n_plan["restrictions"],
                "status": "active",
                "meals": n_plan["meals"],
            }
        ).execute()
        if not np_res.data or not np_res.data[0].get("id"):
            raise RuntimeError("Nutrition plan insert did not return an ID.")
        new_np_id = np_res.data[0]["id"]
    except Exception:
        # Best-effort rollback of any newly inserted partial rows so previous
        # active plans remain intact and untouched.
        if new_wp_id:
            try:
                db.table("workout_plan_exercises").delete().eq("plan_id", new_wp_id).eq("user_id", user_id).execute()
            except Exception:
                pass
            try:
                db.table("workout_plans").delete().eq("id", new_wp_id).eq("user_id", user_id).execute()
            except Exception:
                pass
        if new_np_id:
            try:
                db.table("nutrition_plans").delete().eq("id", new_np_id).eq("user_id", user_id).execute()
            except Exception:
                pass
        raise

    # Archive previous active plans ONLY after all replacement inserts succeeded.
    for old_id in old_wp_ids:
        db.table("workout_plans").update({"status": "archived"}).eq("id", old_id).eq("user_id", user_id).execute()
    for old_id in old_np_ids:
        db.table("nutrition_plans").update({"status": "archived"}).eq("id", old_id).eq("user_id", user_id).execute()

    return {
        "workout_plan": w_plan,
        "nutrition_plan": n_plan,
        "workout_trace": workout_result["trace"],
        "nutrition_trace": nutrition_result["trace"],
        "parsed_constraints": {
            "parser_used": parsed.parser_used,
            "limitation_tags": parsed.limitation_tags,
            "excluded_exercise_ids": parsed.excluded_exercise_ids,
            "dietary_restrictions": parsed.dietary_restrictions,
            "excluded_food_ids": parsed.excluded_food_ids,
            "applied_summary": parsed.applied_summary,
        },
    }


@router.post("/api/v1/onboarding", tags=["Onboarding"])
async def complete_onboarding(
    body: OnboardingRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
) -> dict:
    # Server-side enforcement: Free users can only run initial onboarding once.
    existing_ob = (
        db.table("onboarding_responses")
        .select("user_id")
        .eq("user_id", user.user_id)
        .limit(1)
        .execute()
    )
    if existing_ob.data:
        entitlement = get_active_entitlement(db, user.user_id)
        if not entitlement.can_regenerate_plans:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Onboarding is already completed. Regenerating your personalised workout and nutrition plans requires FormAtlas Pro.",
            )

    # Upsert profile & onboarding answers (initial generation is allowed on Free tier)
    try:
        db.table("profiles").upsert(
            {
                "user_id": user.user_id,
                "age": body.age,
                "height_cm": body.height_cm,
                "country_code": body.country_code,
                "region": body.region,
            }
        ).execute()
        onboarding_payload = body.model_dump(exclude={"training_notes", "nutrition_notes"})
        merged_details = dict(body.equipment_details or {})
        if body.training_notes and body.training_notes.strip():
            merged_details["training_notes"] = body.training_notes.strip()
        if body.nutrition_notes and body.nutrition_notes.strip():
            merged_details["nutrition_notes"] = body.nutrition_notes.strip()

        # Run deterministic engines (and hybrid NLP parser) before persisting
        result = _run_and_persist_plans(db, user.user_id, body)
        if result.get("parsed_constraints", {}).get("applied_summary"):
            merged_details["applied_constraints"] = result["parsed_constraints"]["applied_summary"]
        onboarding_payload["equipment_details"] = merged_details
        onboarding_payload["dietary_restrictions"] = sorted(
            set(r.lower().strip() for r in body.dietary_restrictions if r.strip())
            | set(result.get("parsed_constraints", {}).get("dietary_restrictions", []))
        )

        db.table("onboarding_responses").upsert(
            {
                "user_id": user.user_id,
                **onboarding_payload,
            }
        ).execute()
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to persist onboarding and plans: {exc}",
        ) from exc

    log_audit_event(db, user.user_id, "onboarding_completed", target_user_id=user.user_id)
    return result


@router.post("/api/v1/plans/regenerate", tags=["Plans"])
async def regenerate_plans(
    body: OnboardingRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
) -> dict:
    """
    Permanent workout & nutrition plan regeneration is strictly Pro-only,
    verified server-side against the trusted `entitlements` table.
    """
    entitlement = get_active_entitlement(db, user.user_id)
    if not entitlement.can_regenerate_plans:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Regenerating permanent workout and nutrition plans requires an active Pro subscription.",
        )

    result = _run_and_persist_plans(db, user.user_id, body)
    log_audit_event(
        db,
        user.user_id,
        "plans_regenerated",
        target_user_id=user.user_id,
        metadata={"entitlement_source": entitlement.source},
    )
    return result
