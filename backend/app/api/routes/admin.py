from datetime import datetime, timezone
from typing import Literal
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel, Field
from supabase import Client

from app.core.security import AuthenticatedUser
from app.database.supabase import get_supabase_client
from app.services.audit_service import log_audit_event
from app.services.body_fat_service import (
    estimate_body_fat_bmi,
    estimate_body_fat_navy,
)
from app.services.photo_body_fat_service import estimate_body_fat_from_photo
from app.services.entitlement_service import (
    get_active_entitlement,
    get_user_role,
    require_admin,
)

PROGRESS_BUCKET = "progress-photos"


def _create_signed_url(db: Client, storage_path: str) -> str | None:
    try:
        res = db.storage.from_(PROGRESS_BUCKET).create_signed_url(storage_path, 3600)
        if isinstance(res, dict):
            return res.get("signedURL") or res.get("signedUrl")
    except Exception:
        return None
    return None


class BodyFatTestRequest(BaseModel):
    sex: Literal["male", "female"]
    age: int = Field(ge=13, le=120, default=25)
    height_cm: float = Field(ge=100, le=250)
    weight_kg: float = Field(ge=25, le=350)
    waist_cm: float | None = Field(default=None, ge=40, le=220)
    neck_cm: float | None = Field(default=None, ge=20, le=70)
    hip_cm: float | None = Field(default=None, ge=50, le=220)

router = APIRouter(prefix="/api/v1/admin", tags=["Admin"])


class GrantEntitlementRequest(BaseModel):
    target_user_id: str | None = None
    email: str | None = None
    source: Literal["admin_granted", "owner", "promotional"] = "admin_granted"
    expires_at: str | None = None
    note: str | None = Field(default=None, max_length=240)


def _resolve_user_id_by_email(db: Client, email: str) -> str | None:
    target = email.strip().lower()
    try:
        users = db.auth.admin.list_users()
        for u in users:
            if (getattr(u, "email", None) or "").lower() == target:
                return getattr(u, "id", None)
    except Exception:
        return None
    return None


@router.get("/users")
async def list_admin_users(
    _admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
) -> list[dict]:
    results: list[dict] = []
    try:
        auth_users = db.auth.admin.list_users()
    except Exception:
        return results

    for u in auth_users:
        uid = getattr(u, "id", "")
        email = getattr(u, "email", "")
        meta = getattr(u, "user_metadata", None) or {}
        ent = get_active_entitlement(db, uid)
        role = get_user_role(db, uid)
        active_ent_id = None
        if ent.tier == "pro":
            try:
                er = (
                    db.table("entitlements")
                    .select("id")
                    .eq("user_id", uid)
                    .eq("tier", "pro")
                    .is_("revoked_at", "null")
                    .order("created_at", desc=True)
                    .limit(1)
                    .execute()
                )
                if er.data:
                    active_ent_id = er.data[0]["id"]
            except Exception:
                pass

        results.append(
            {
                "user_id": uid,
                "email": email,
                "display_name": meta.get("full_name") or email,
                "role": role,
                "tier": ent.tier,
                "entitlement_source": ent.source,
                "active_entitlement_id": active_ent_id,
            }
        )
    return results


class RevokeEntitlementRequest(BaseModel):
    entitlement_id: str
    target_user_id: str
    note: str | None = Field(default=None, max_length=240)


@router.delete("/users/{target_user_id}")
async def delete_admin_user(
    target_user_id: str,
    admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
) -> dict:
    """
    Permanently deletes a user account from Supabase Auth (and removes their
    stored progress photos). Cascading foreign keys clean up user records so
    they must register a new account to sign in again.
    """
    if target_user_id == admin.user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot delete your own admin account.",
        )

    # Best-effort cleanup of stored progress photos
    try:
        photos_res = (
            db.table("progress_photos")
            .select("storage_path")
            .eq("user_id", target_user_id)
            .execute()
        )
        paths = [
            row["storage_path"]
            for row in (photos_res.data or [])
            if row.get("storage_path")
        ]
        if paths:
            db.storage.from_(PROGRESS_BUCKET).remove(paths)
    except Exception:
        pass

    try:
        db.auth.admin.delete_user(target_user_id)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to delete user account: {exc}",
        ) from exc

    log_audit_event(
        db,
        admin.user_id,
        "admin_deleted_user",
        target_user_id=target_user_id,
    )
    return {"status": "deleted", "user_id": target_user_id}


class FeatureFlagUpdateRequest(BaseModel):
    enabled: bool
    description: str | None = Field(default=None, max_length=240)


@router.get("/overview")
async def get_admin_overview(
    _admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
) -> dict:
    def safe_select(table: str, limit: int = 25) -> list[dict]:
        try:
            res = db.table(table).select("*").limit(limit).execute()
            return res.data or []
        except Exception:
            return []

    ai_logs = safe_select("ai_usage_logs", 50)
    traces = safe_select("engine_traces", 25)
    audit = safe_select("audit_logs", 30)
    flags = safe_select("feature_flags", 50)
    entitlements = safe_select("entitlements", 50)
    photos = safe_select("progress_photos", 50)
    workout_plans = safe_select("workout_plans", 50)
    nutrition_plans = safe_select("nutrition_plans", 50)

    llm_calls = sum(1 for l in ai_logs if not l.get("handled_without_llm"))
    non_llm_calls = sum(1 for l in ai_logs if l.get("handled_without_llm"))
    avg_latency = (
        round(sum(l.get("latency_ms", 0) for l in ai_logs) / len(ai_logs))
        if ai_logs
        else 0
    )

    return {
        "metrics": {
            "ai_calls_sampled": len(ai_logs),
            "llm_calls": llm_calls,
            "non_llm_calls": non_llm_calls,
            "avg_latency_ms": avg_latency,
            "total_photos_sampled": len(photos),
            "total_workout_plans_sampled": len(workout_plans),
            "total_nutrition_plans_sampled": len(nutrition_plans),
            "active_entitlements_sampled": sum(
                1 for e in entitlements if not e.get("revoked_at") and e.get("tier") == "pro"
            ),
        },
        "entitlements": entitlements,
        "engine_traces": traces,
        "feature_flags": flags,
        "audit_logs": audit,
    }


@router.get("/photos")
async def list_all_photos_for_admin(
    admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
) -> list[dict]:
    """
    Admin photo audit view. Writes an audit log whenever photos are reviewed.
    Uses short-lived signed URLs (never makes the bucket public).
    """
    rows = (
        db.table("progress_photos")
        .select("id, user_id, date_iso, storage_path, note, consent_accepted_at, created_at")
        .order("created_at", desc=True)
        .limit(40)
        .execute()
        .data
        or []
    )
    user_map: dict[str, dict] = {}
    try:
        for u in db.auth.admin.list_users():
            uid = getattr(u, "id", "")
            meta = getattr(u, "user_metadata", None) or {}
            user_map[uid] = {
                "email": getattr(u, "email", ""),
                "display_name": meta.get("full_name") or getattr(u, "email", ""),
                "anatomy_sex": meta.get("anatomy_sex") or "male",
            }
    except Exception:
        pass

    results = []
    for row in rows:
        uid = row["user_id"]
        info = user_map.get(uid, {"email": uid, "display_name": uid, "anatomy_sex": "male"})
        results.append(
            {
                **row,
                "user_email": info["email"],
                "user_name": info["display_name"],
                "anatomy_sex": info["anatomy_sex"],
                "signed_url": _create_signed_url(db, row["storage_path"]),
            }
        )

    log_audit_event(
        db,
        actor_user_id=admin.user_id,
        action="admin_reviewed_progress_photos",
        metadata={"photo_count": len(results)},
    )
    return results


@router.get("/users/{target_user_id}/details")
async def get_admin_user_details(
    target_user_id: str,
    admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
) -> dict:
    """
    Full 360° Admin User Inspector: profile, onboarding, plans, measurements,
    calculated body fat estimate, sessions, logs, and signed photo URLs.
    """
    def eq_select(table: str, order_col: str | None = None, limit: int = 20) -> list[dict]:
        try:
            q = db.table(table).select("*").eq("user_id", target_user_id)
            if order_col:
                q = q.order(order_col, desc=True)
            return q.limit(limit).execute().data or []
        except Exception:
            return []

    profiles = eq_select("profiles", limit=1)
    onboarding = eq_select("onboarding_responses", limit=1)
    workout_plans = eq_select("workout_plans", "created_at", 5)
    nutrition_plans = eq_select("nutrition_plans", "created_at", 5)
    measurements = eq_select("body_measurements", "date_iso", 20)
    sessions = eq_select("workout_sessions", "date_iso", 20)
    nutrition_logs = eq_select("nutrition_logs", "date_iso", 20)
    raw_photos = eq_select("progress_photos", "date_iso", 20)

    photos = [
        {**p, "signed_url": _create_signed_url(db, p["storage_path"])}
        for p in raw_photos
    ]

    # Compute deterministic body-fat estimate when onboarding data exists
    body_fat = None
    if onboarding:
        ob = onboarding[0]
        latest_weight = (
            float(measurements[0]["weight_kg"])
            if measurements
            else float(ob.get("weight_kg", 70))
        )
        latest_waist = (
            float(measurements[0]["waist_cm"])
            if measurements and measurements[0].get("waist_cm")
            else None
        )
        sex = "male"
        try:
            u = db.auth.admin.get_user_by_id(target_user_id)
            meta = getattr(getattr(u, "user", None), "user_metadata", None) or {}
            if meta.get("anatomy_sex") in ("male", "female"):
                sex = meta["anatomy_sex"]
        except Exception:
            pass

        try:
            body_fat = estimate_body_fat_bmi(
                sex=sex,
                age=int(ob.get("age", 25)),
                height_cm=float(ob.get("height_cm", 170)),
                weight_kg=latest_weight,
            ).to_dict()
            if latest_waist:
                body_fat["latest_waist_cm"] = latest_waist
        except ValueError:
            body_fat = None

    log_audit_event(
        db,
        actor_user_id=admin.user_id,
        target_user_id=target_user_id,
        action="admin_inspected_user_360",
        metadata={"photos_returned": len(photos)},
    )

    return {
        "user_id": target_user_id,
        "entitlement": get_active_entitlement(db, target_user_id).__dict__,
        "role": get_user_role(db, target_user_id),
        "profile": profiles[0] if profiles else None,
        "onboarding": onboarding[0] if onboarding else None,
        "workout_plans": workout_plans,
        "nutrition_plans": nutrition_plans,
        "measurements": measurements,
        "workout_sessions": sessions,
        "nutrition_logs": nutrition_logs,
        "photos": photos,
        "body_fat_estimate": body_fat,
    }


@router.post("/body-fat/test")
async def test_body_fat_algorithm(
    body: BodyFatTestRequest,
    _admin: AuthenticatedUser = Depends(require_admin),
) -> dict:
    """
    Allows Admin to interactively verify the U.S. Navy Circumference and
    Deurenberg BMI fallback body-fat estimation formulas.
    """
    try:
        bmi_est = estimate_body_fat_bmi(
            sex=body.sex,
            age=body.age,
            height_cm=body.height_cm,
            weight_kg=body.weight_kg,
        ).to_dict()
        navy_est = None
        if body.waist_cm is not None and body.neck_cm is not None:
            navy_est = estimate_body_fat_navy(
                sex=body.sex,
                height_cm=body.height_cm,
                waist_cm=body.waist_cm,
                neck_cm=body.neck_cm,
                hip_cm=body.hip_cm,
                weight_kg=body.weight_kg,
            ).to_dict()
        return {"navy_estimate": navy_est, "bmi_fallback": bmi_est}
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc


@router.post("/photos/{photo_id}/analyze")
async def analyze_user_photo_for_admin(
    photo_id: str,
    admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
) -> dict:
    """Downloads a private user progress photo and runs the OpenCV body-fat estimator."""
    rows = (
        db.table("progress_photos")
        .select("id, user_id, storage_path, date_iso")
        .eq("id", photo_id)
        .limit(1)
        .execute()
        .data
        or []
    )
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Progress photo not found.",
        )
    photo = rows[0]
    uid = photo["user_id"]

    # Fetch user's onboarding stats for height/weight/age
    ob_rows = (
        db.table("onboarding_responses")
        .select("age, height_cm, weight_kg")
        .eq("user_id", uid)
        .limit(1)
        .execute()
        .data
        or []
    )
    ob = ob_rows[0] if ob_rows else {}
    age = int(ob.get("age") or 25)
    height_cm = float(ob.get("height_cm") or 175.0)
    weight_kg = float(ob.get("weight_kg") or 72.0)

    sex = "male"
    try:
        u = db.auth.admin.get_user_by_id(uid)
        meta = getattr(getattr(u, "user", None), "user_metadata", None) or {}
        if meta.get("anatomy_sex") in ("male", "female"):
            sex = meta["anatomy_sex"]
    except Exception:
        pass

    try:
        content = db.storage.from_(PROGRESS_BUCKET).download(photo["storage_path"])
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to download photo from private storage.",
        ) from exc

    result = estimate_body_fat_from_photo(
        content=content,
        sex=sex,
        age=age,
        height_cm=height_cm,
        weight_kg=weight_kg,
    )
    log_audit_event(
        db,
        actor_user_id=admin.user_id,
        target_user_id=uid,
        action="admin_analyzed_progress_photo",
        metadata={"photo_id": photo_id, "body_fat_pct": result.get("body_fat_pct")},
    )
    return result


@router.delete("/photos/{photo_id}")
async def delete_user_photo_for_admin(
    photo_id: str,
    admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
) -> dict:
    """Admin-only deletion of a user progress photo from storage and database."""
    rows = (
        db.table("progress_photos")
        .select("id, user_id, storage_path")
        .eq("id", photo_id)
        .limit(1)
        .execute()
        .data
        or []
    )
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Progress photo not found.",
        )
    photo = rows[0]
    try:
        db.storage.from_(PROGRESS_BUCKET).remove([photo["storage_path"]])
    except Exception:
        pass
    db.table("progress_photos").delete().eq("id", photo_id).execute()
    log_audit_event(
        db,
        actor_user_id=admin.user_id,
        target_user_id=photo["user_id"],
        action="admin_deleted_progress_photo",
        metadata={"photo_id": photo_id, "storage_path": photo["storage_path"]},
    )
    return {"deleted": True, "id": photo_id}


@router.post("/body-fat/from-photo")
async def test_body_fat_from_photo_admin(
    file: UploadFile = File(...),
    sex: str = Form("male"),
    age: int = Form(25),
    height_cm: float = Form(175.0),
    weight_kg: float = Form(72.0),
    _admin: AuthenticatedUser = Depends(require_admin),
) -> dict:
    """Admin-only endpoint to verify OpenCV photo body-fat estimation live."""
    content = await file.read()
    if not content or len(content) > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Photo must be non-empty and under 5 MB.",
        )
    try:
        return estimate_body_fat_from_photo(
            content=content,
            sex=sex,
            age=age,
            height_cm=height_cm,
            weight_kg=weight_kg,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc


@router.post("/entitlements/grant")
async def grant_pro_entitlement(
    body: GrantEntitlementRequest,
    admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
) -> dict:
    """
    Grants Pro entitlement by user UUID or Gmail/email (does NOT grant admin role).
    """
    target_id = body.target_user_id
    if not target_id and body.email:
        target_id = _resolve_user_id_by_email(db, body.email)
    if not target_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found for the provided email or UUID.",
        )

    res = db.table("entitlements").insert(
        {
            "user_id": target_id,
            "tier": "pro",
            "source": body.source,
            "expires_at": body.expires_at,
            "granted_by": admin.user_id,
            "note": body.note,
        }
    ).execute()
    log_audit_event(
        db,
        actor_user_id=admin.user_id,
        target_user_id=target_id,
        action="entitlement_granted_pro",
        metadata={"source": body.source, "email": body.email, "expires_at": body.expires_at},
    )
    return {"granted": True, "entitlement": (res.data or [None])[0]}


@router.post("/entitlements/revoke")
async def revoke_pro_entitlement(
    body: RevokeEntitlementRequest,
    admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
) -> dict:
    now_iso = datetime.now(timezone.utc).isoformat()
    db.table("entitlements").update({"revoked_at": now_iso}).eq(
        "id", body.entitlement_id
    ).eq("user_id", body.target_user_id).execute()
    log_audit_event(
        db,
        actor_user_id=admin.user_id,
        target_user_id=body.target_user_id,
        action="entitlement_revoked",
        metadata={"entitlement_id": body.entitlement_id, "note": body.note},
    )
    return {"revoked": True, "revoked_at": now_iso}


@router.put("/feature-flags/{key}")
async def update_feature_flag(
    key: str,
    body: FeatureFlagUpdateRequest,
    admin: AuthenticatedUser = Depends(require_admin),
    db: Client = Depends(get_supabase_client),
) -> dict:
    res = db.table("feature_flags").upsert(
        {
            "key": key,
            "enabled": body.enabled,
            "description": body.description,
            "updated_by": admin.user_id,
        }
    ).execute()
    log_audit_event(
        db,
        actor_user_id=admin.user_id,
        action="feature_flag_updated",
        metadata={"key": key, "enabled": body.enabled},
    )
    return {"flag": (res.data or [None])[0]}
