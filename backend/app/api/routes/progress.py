from datetime import datetime, timezone
from uuid import uuid4
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel, Field
from supabase import Client

from app.core.security import AuthenticatedUser, get_current_user
from app.database.supabase import get_supabase_client
from app.services.body_fat_service import (
    estimate_body_fat_bmi,
    estimate_body_fat_navy,
    inspect_photo_integrity,
)
from app.services.entitlement_service import get_active_entitlement
from app.services.photo_body_fat_service import estimate_body_fat_from_photo

router = APIRouter()

PROGRESS_BUCKET = "progress-photos"
ALLOWED_IMAGE_TYPES = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}
MAX_PHOTO_BYTES = 5 * 1024 * 1024
FREE_MAX_PHOTOS = 6
PRO_MAX_PHOTOS = 30


class MeasurementCreate(BaseModel):
    date_iso: str
    weight_kg: float = Field(gt=20, le=350)
    waist_cm: float | None = Field(default=None, gt=0, le=300)
    chest_cm: float | None = Field(default=None, gt=0, le=300)
    arms_cm: float | None = Field(default=None, gt=0, le=120)
    thighs_cm: float | None = Field(default=None, gt=0, le=150)


class WorkoutSessionCreate(BaseModel):
    date_iso: str
    workout_name: str = Field(min_length=1, max_length=120)
    duration_min: int = Field(gt=0, le=300)
    top_lift_note: str | None = Field(default=None, max_length=180)


class NutritionLogCreate(BaseModel):
    date_iso: str
    calories_kcal: int = Field(gt=0, le=15000)
    protein_g: float = Field(ge=0, le=600)
    within_budget: bool = True


@router.get("/api/v1/progress/summary", tags=["Progress"])
async def get_progress_summary(
    user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
) -> dict:
    measurements = (
        db.table("body_measurements")
        .select("*")
        .eq("user_id", user.user_id)
        .order("date_iso", desc=True)
        .limit(50)
        .execute()
        .data
        or []
    )
    sessions = (
        db.table("workout_sessions")
        .select("*")
        .eq("user_id", user.user_id)
        .order("date_iso", desc=True)
        .limit(50)
        .execute()
        .data
        or []
    )
    nutrition = (
        db.table("nutrition_logs")
        .select("*")
        .eq("user_id", user.user_id)
        .order("date_iso", desc=True)
        .limit(50)
        .execute()
        .data
        or []
    )
    return {
        "measurements": measurements,
        "workout_sessions": sessions,
        "nutrition_logs": nutrition,
    }


@router.post("/api/v1/progress/measurements", tags=["Progress"])
async def add_measurement(
    body: MeasurementCreate,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
) -> dict:
    res = db.table("body_measurements").insert(
        {
            "user_id": user.user_id,
            **body.model_dump(),
            "source": "user-entered",
        }
    ).execute()
    if not res.data:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save measurement.",
        )
    return res.data[0]


@router.post("/api/v1/progress/workouts", tags=["Progress"])
async def add_workout_session(
    body: WorkoutSessionCreate,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
) -> dict:
    res = db.table("workout_sessions").insert(
        {"user_id": user.user_id, **body.model_dump()}
    ).execute()
    if not res.data:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save workout session.",
        )
    return res.data[0]


@router.post("/api/v1/progress/nutrition", tags=["Progress"])
async def add_nutrition_log(
    body: NutritionLogCreate,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
) -> dict:
    res = db.table("nutrition_logs").insert(
        {"user_id": user.user_id, **body.model_dump()}
    ).execute()
    if not res.data:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save nutrition log.",
        )
    return res.data[0]


def _create_signed_url(db: Client, storage_path: str) -> str | None:
    try:
        res = db.storage.from_(PROGRESS_BUCKET).create_signed_url(
            storage_path, 3600
        )
        if isinstance(res, dict):
            return res.get("signedURL") or res.get("signedUrl")
    except Exception:
        return None
    return None


@router.get("/api/v1/progress/photos", tags=["Progress"])
async def list_progress_photos(
    user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
) -> list[dict]:
    rows = (
        db.table("progress_photos")
        .select("id, date_iso, storage_path, note, created_at")
        .eq("user_id", user.user_id)
        .order("date_iso", desc=True)
        .limit(50)
        .execute()
        .data
        or []
    )
    results = []
    for row in rows:
        signed_url = _create_signed_url(db, row["storage_path"])
        results.append({**row, "signed_url": signed_url})
    return results


@router.post("/api/v1/progress/photos", tags=["Progress"])
async def upload_progress_photo(
    file: UploadFile = File(...),
    date_iso: str = Form(...),
    consent_accepted: bool = Form(...),
    note: str | None = Form(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
) -> dict:
    if not consent_accepted:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit consent is required before uploading progress photos.",
        )

    today_str = datetime.now(timezone.utc).date().isoformat()
    if date_iso > today_str:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Photo date cannot be in the future. Please select today or an earlier date.",
        )

    ext = ALLOWED_IMAGE_TYPES.get(file.content_type or "")
    if not ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image format. Use JPEG, PNG, or WebP.",
        )

    content = await file.read()
    if not content or len(content) > MAX_PHOTO_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Photo must be non-empty and under 5 MB.",
        )

    # Enforce Free vs Pro photo storage limit (Supabase free-tier memory control)
    entitlement = get_active_entitlement(db, user.user_id)
    max_photos = PRO_MAX_PHOTOS if entitlement.tier == "pro" else FREE_MAX_PHOTOS
    existing_photos = (
        db.table("progress_photos")
        .select("id")
        .eq("user_id", user.user_id)
        .execute()
        .data
        or []
    )
    if len(existing_photos) >= max_photos:
        msg = (
            f"You have reached your Pro limit of {PRO_MAX_PHOTOS} progress photos. Please delete an older photo to upload a new one."
            if entitlement.tier == "pro"
            else f"Free plan includes up to {FREE_MAX_PHOTOS} progress photos. Delete an older photo or upgrade to Pro for up to {PRO_MAX_PHOTOS} photos."
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=msg,
        )

    # Required folder structure: progress-photos/{USER_AUTH_ID}/{filename}
    storage_path = f"{user.user_id}/{uuid4().hex}.{ext}"

    try:
        db.storage.from_(PROGRESS_BUCKET).upload(
            path=storage_path,
            file=content,
            file_options={"content-type": file.content_type or "image/jpeg"},
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to upload photo to private storage.",
        ) from exc

    now_iso = datetime.now(timezone.utc).isoformat()
    res = db.table("progress_photos").insert(
        {
            "user_id": user.user_id,
            "date_iso": date_iso,
            "storage_path": storage_path,
            "note": note.strip() if note else None,
            "consent_accepted_at": now_iso,
        }
    ).execute()

    if not res.data:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save photo metadata.",
        )

    record = res.data[0]
    integrity = inspect_photo_integrity(content)
    return {
        **record,
        "signed_url": _create_signed_url(db, storage_path),
        "integrity": integrity,
    }


class BodyFatCalcRequest(BaseModel):
    sex: str = Field(pattern="^(male|female)$")
    age: int = Field(ge=13, le=120, default=25)
    height_cm: float = Field(ge=100, le=250)
    weight_kg: float = Field(ge=25, le=350)
    waist_cm: float | None = Field(default=None, ge=40, le=220)
    neck_cm: float | None = Field(default=None, ge=20, le=70)
    hip_cm: float | None = Field(default=None, ge=50, le=220)


@router.post("/api/v1/progress/body-fat", tags=["Progress"])
async def calculate_user_body_fat(
    body: BodyFatCalcRequest,
    _user: AuthenticatedUser = Depends(get_current_user),
) -> dict:
    try:
        if body.waist_cm is not None and body.neck_cm is not None:
            if body.sex == "male" or body.hip_cm is not None:
                return estimate_body_fat_navy(
                    sex=body.sex,
                    height_cm=body.height_cm,
                    waist_cm=body.waist_cm,
                    neck_cm=body.neck_cm,
                    hip_cm=body.hip_cm,
                    weight_kg=body.weight_kg,
                ).to_dict()
        return estimate_body_fat_bmi(
            sex=body.sex,
            age=body.age,
            height_cm=body.height_cm,
            weight_kg=body.weight_kg,
        ).to_dict()
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc


@router.post("/api/v1/progress/body-fat/from-photo", tags=["Progress"])
async def calculate_user_body_fat_from_photo(
    file: UploadFile = File(...),
    sex: str = Form(...),
    age: int = Form(25),
    height_cm: float = Form(...),
    weight_kg: float = Form(...),
    _user: AuthenticatedUser = Depends(get_current_user),
) -> dict:
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image format. Use JPEG, PNG, or WebP.",
        )
    content = await file.read()
    if not content or len(content) > MAX_PHOTO_BYTES:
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


@router.delete("/api/v1/progress/photos/{photo_id}", tags=["Progress"])
async def delete_progress_photo(
    photo_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
) -> dict:
    existing = (
        db.table("progress_photos")
        .select("id, storage_path")
        .eq("id", photo_id)
        .eq("user_id", user.user_id)
        .limit(1)
        .execute()
    )
    if not existing.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Progress photo not found.",
        )

    storage_path = existing.data[0]["storage_path"]
    try:
        db.storage.from_(PROGRESS_BUCKET).remove([storage_path])
    except Exception:
        pass

    db.table("progress_photos").delete().eq("id", photo_id).eq(
        "user_id", user.user_id
    ).execute()
    return {"deleted": True, "id": photo_id}
