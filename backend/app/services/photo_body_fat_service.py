import math
import cv2
import numpy as np

from app.services.body_fat_service import (
    _classify_body_fat,
    estimate_body_fat_bmi,
    estimate_body_fat_navy,
    inspect_photo_integrity,
)


def _ellipse_circumference(width_cm: float, depth_ratio: float) -> float:
    """Ramanujan approximation of ellipse circumference given width and depth/width ratio."""
    a = max(1.0, width_cm / 2.0)
    b = max(1.0, a * depth_ratio)
    h = ((a - b) ** 2) / ((a + b) ** 2)
    return math.pi * (a + b) * (1.0 + (3.0 * h) / (10.0 + math.sqrt(4.0 - 3.0 * h)))


def _band_width_px(mask: np.ndarray, y_ratio: float, band_rows: int = 5) -> float:
    h, _w = mask.shape
    center_y = max(0, min(h - 1, int(h * y_ratio)))
    half = band_rows // 2
    widths: list[int] = []
    for y in range(max(0, center_y - half), min(h, center_y + half + 1)):
        xs = np.where(mask[y] > 0)[0]
        if len(xs) >= 2:
            widths.append(int(xs[-1] - xs[0]))
    if not widths:
        return 0.0
    widths.sort()
    return float(widths[len(widths) // 2])


def _extract_person_mask(image: np.ndarray) -> tuple[np.ndarray, bool, str]:
    """
    Uses OpenCV HOG people detection when available, then applies GrabCut
    inside the detected/center portrait box to isolate the foreground silhouette.
    """
    h, w = image.shape[:2]
    detector_used = "grabcut_center"
    person_detected = False
    rect = (int(w * 0.10), int(h * 0.05), int(w * 0.80), int(h * 0.90))

    if hasattr(cv2, "HOGDescriptor") and hasattr(cv2, "HOGDescriptor_getDefaultPeopleDetector"):
        hog = cv2.HOGDescriptor()
        hog.setSVMDetector(cv2.HOGDescriptor_getDefaultPeopleDetector())
        rects, _weights = hog.detectMultiScale(
            image, winStride=(8, 8), padding=(8, 8), scale=1.05
        )
        if len(rects) > 0:
            rx, ry, rw, rh = max(rects, key=lambda r: r[2] * r[3])
            if rh > h * 0.35 and rw > w * 0.15:
                rect = (int(rx), int(ry), int(min(rw, w - rx - 1)), int(min(rh, h - ry - 1)))
                person_detected = True
                detector_used = "hog_grabcut"

    mask = np.zeros((h, w), np.uint8)
    bg_model = np.zeros((1, 65), np.float64)
    fg_model = np.zeros((1, 65), np.float64)

    try:
        cv2.grabCut(image, mask, rect, bg_model, fg_model, 3, cv2.GC_INIT_WITH_RECT)
        fg_mask = np.where((mask == 2) | (mask == 0), 0, 1).astype("uint8")
    except cv2.error:
        fg_mask = np.zeros((h, w), dtype="uint8")

    # Clean noise with morphological close/open
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    fg_mask = cv2.morphologyEx(fg_mask, cv2.MORPH_OPEN, kernel)
    fg_mask = cv2.morphologyEx(fg_mask, cv2.MORPH_CLOSE, kernel)

    coverage = float(np.count_nonzero(fg_mask)) / float(h * w)
    if coverage >= 0.08 and coverage <= 0.85:
        person_detected = True

    return fg_mask, person_detected, detector_used


def _category_suggestions(category: str) -> list[str]:
    """Short, practical, non-medical nutrition & training suggestions by category."""
    cat = category.lower()
    if "above" in cat:
        return [
            "Focus on a gentle calorie deficit (300–400 kcal/day) with high protein to protect muscle.",
            "Pair 3–4 weekly strength sessions with 7,000–10,000 daily steps for steady fat loss.",
        ]
    if "average" in cat:
        return [
            "Keep protein consistent (around 1.6–2.0g per kg of body weight) across your daily meals.",
            "Stay at maintenance calories or a slight deficit if you want to lean out gradually.",
        ]
    if "fitness" in cat:
        return [
            "Great range for steady progress — stay consistent with progressive overload and sleep.",
            "Fuel workouts with balanced carbs and enough daily protein to support recovery.",
        ]
    if "athletes" in cat:
        return [
            "Avoid pushing calories too low; prioritize recovery, sleep, and steady strength gains.",
            "Focus on nutrient-dense whole foods to keep energy and performance high.",
        ]
    return [
        "Avoid aggressive dieting — prioritize balanced meals and adequate healthy fats.",
        "Speak with a qualified coach or healthcare professional before cutting calories further.",
    ]


def estimate_body_fat_from_photo(
    content: bytes,
    sex: str,
    age: int,
    height_cm: float,
    weight_kg: float,
) -> dict:
    """
    Estimates approximate body-fat % from a photo using OpenCV silhouette
    extraction + ellipse circumference estimation + U.S. Navy formula,
    sanity-blended with the Deurenberg BMI estimate.

    Always labels output honestly as an approximate visual estimate.
    """
    sex_norm = sex.lower().strip()
    if sex_norm not in ("male", "female"):
        raise ValueError("sex must be 'male' or 'female'.")

    integrity = inspect_photo_integrity(content)
    bmi_est = estimate_body_fat_bmi(
        sex=sex_norm,
        age=age,
        height_cm=height_cm,
        weight_kg=weight_kg,
    )

    arr = np.frombuffer(content, dtype=np.uint8)
    raw = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if raw is None:
        return {
            **bmi_est.to_dict(),
            "photo_valid": False,
            "user_message": "We could not read this image file. Please upload a clear JPEG, PNG, or WebP photo.",
            "range_low_pct": round(max(4.0, bmi_est.body_fat_pct - 6.0), 1),
            "range_high_pct": round(min(60.0, bmi_est.body_fat_pct + 6.0), 1),
            "confidence_level": "low",
            "method": "Deurenberg BMI Fallback (Invalid Image)",
            "suggestions": _category_suggestions(bmi_est.category),
            "quality_checks": {
                "readable": False,
                "person_detected": False,
                "detector": "none",
            },
            "estimated_measurements_cm": None,
            "integrity": integrity,
        }

    orig_h, orig_w = raw.shape[:2]
    max_dim = 640
    if orig_h > max_dim or orig_w > max_dim:
        scale = max_dim / float(max(orig_h, orig_w))
        img = cv2.resize(raw, (int(orig_w * scale), int(orig_h * scale)))
    else:
        img = raw

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    brightness = round(float(np.mean(gray)), 1)
    blur_score = round(float(cv2.Laplacian(gray, cv2.CV_64F).var()), 1)

    quality_checks = {
        "readable": True,
        "width_px": orig_w,
        "height_px": orig_h,
        "brightness_mean": brightness,
        "blur_score": blur_score,
        "low_resolution": orig_w < 200 or orig_h < 300,
        "poor_lighting": brightness < 45 or brightness > 220,
        "is_blurry": blur_score < 35.0,
    }

    fg_mask, person_detected, detector_used = _extract_person_mask(img)
    quality_checks["person_detected"] = person_detected
    quality_checks["detector"] = detector_used

    ys = np.where(fg_mask > 0)[0]
    if (
        not person_detected
        or len(ys) < 40
        or quality_checks["low_resolution"]
        or quality_checks["poor_lighting"]
        or quality_checks["is_blurry"]
    ):
        reason = (
            "The photo looks too dark or too bright."
            if quality_checks["poor_lighting"]
            else "The photo is a bit blurry."
            if quality_checks["is_blurry"]
            else "The image resolution is too low."
            if quality_checks["low_resolution"]
            else "We couldn't clearly see a standing person and waist/torso in this photo."
        )
        return {
            **bmi_est.to_dict(),
            "photo_valid": False,
            "user_message": f"{reason} Please upload an appropriate, well-lit full-body photo where your waist and torso are clearly visible.",
            "range_low_pct": round(max(4.0, bmi_est.body_fat_pct - 6.0), 1),
            "range_high_pct": round(min(60.0, bmi_est.body_fat_pct + 6.0), 1),
            "confidence_level": "low",
            "method": "Deurenberg BMI Fallback (Photo Silhouette Unclear)",
            "confidence_note": (
                "Could not isolate a clear full-body silhouette from this photo. "
                "Please upload a well-lit, front-facing full-body photo."
            ),
            "suggestions": _category_suggestions(bmi_est.category),
            "quality_checks": quality_checks,
            "estimated_measurements_cm": None,
            "integrity": integrity,
        }

    top_y, bot_y = int(ys.min()), int(ys.max())
    cropped = fg_mask[top_y : bot_y + 1, :]
    person_h_px = max(1, cropped.shape[0])
    cm_per_px = height_cm / float(person_h_px)

    neck_px = _band_width_px(cropped, 0.14)
    shoulder_px = _band_width_px(cropped, 0.23)
    waist_px = _band_width_px(cropped, 0.43)
    hip_px = _band_width_px(cropped, 0.53)

    if waist_px <= 0 or neck_px <= 0 or (sex_norm == "female" and hip_px <= 0):
        return {
            **bmi_est.to_dict(),
            "photo_valid": False,
            "user_message": "We couldn't see your waist and torso clearly. Please upload a front-facing full-body photo with your stomach area visible.",
            "range_low_pct": round(max(4.0, bmi_est.body_fat_pct - 6.0), 1),
            "range_high_pct": round(min(60.0, bmi_est.body_fat_pct + 6.0), 1),
            "confidence_level": "low",
            "method": "Deurenberg BMI Fallback (Incomplete Framing)",
            "suggestions": _category_suggestions(bmi_est.category),
            "quality_checks": quality_checks,
            "estimated_measurements_cm": None,
            "integrity": integrity,
        }

    # Estimate circumferences from silhouette widths + anatomical depth ratios
    neck_cm_est = _ellipse_circumference(neck_px * cm_per_px, 0.95)
    waist_cm_est = _ellipse_circumference(
        waist_px * cm_per_px, 0.72 if sex_norm == "male" else 0.68
    )
    hip_cm_est = _ellipse_circumference(
        hip_px * cm_per_px, 0.70 if sex_norm == "male" else 0.74
    )

    # Clamp to safe physiological ranges
    neck_cm_est = round(max(28.0, min(55.0, neck_cm_est)), 1)
    waist_cm_est = round(max(55.0, min(160.0, waist_cm_est)), 1)
    hip_cm_est = round(max(70.0, min(170.0, hip_cm_est)), 1)

    if sex_norm == "male" and waist_cm_est <= neck_cm_est + 5.0:
        waist_cm_est = round(neck_cm_est + 12.0, 1)

    shoulder_to_waist = (
        round(shoulder_px / waist_px, 2) if waist_px > 0 else None
    )
    waist_to_hip = (
        round(waist_cm_est / hip_cm_est, 2) if hip_cm_est > 0 else None
    )

    navy_est = estimate_body_fat_navy(
        sex=sex_norm,
        height_cm=height_cm,
        waist_cm=waist_cm_est,
        neck_cm=neck_cm_est,
        hip_cm=hip_cm_est if sex_norm == "female" else None,
        weight_kg=weight_kg,
    )

    # Sanity-blend CV+Navy with BMI so lighting/clothing never yields wild extremes
    blended_pct = round(
        max(4.0, min(55.0, 0.60 * navy_est.body_fat_pct + 0.40 * bmi_est.body_fat_pct)),
        1,
    )
    fat_mass = round(weight_kg * (blended_pct / 100.0), 1)
    lean_mass = round(weight_kg - fat_mass, 1)

    return {
        "photo_valid": True,
        "user_message": None,
        "body_fat_pct": blended_pct,
        "range_low_pct": round(max(4.0, blended_pct - 4.5), 1),
        "range_high_pct": round(min(60.0, blended_pct + 4.5), 1),
        "lean_mass_kg": lean_mass,
        "fat_mass_kg": fat_mass,
        "category": _classify_body_fat(sex_norm, blended_pct),
        "suggestions": _category_suggestions(_classify_body_fat(sex_norm, blended_pct)),
        "method": "OpenCV Silhouette + U.S. Navy Estimate (Beta)",
        "confidence_level": "medium",
        "confidence_note": (
            "Approximate visual estimate (~±4.5% range) computed using OpenCV "
            "silhouette extraction, estimated circumferences, U.S. Navy formula, "
            "and BMI sanity-blending. Not a clinical/DEXA scan."
        ),
        "quality_checks": quality_checks,
        "estimated_measurements_cm": {
            "neck_cm": neck_cm_est,
            "waist_cm": waist_cm_est,
            "hip_cm": hip_cm_est,
            "shoulder_to_waist_ratio": shoulder_to_waist,
            "waist_to_hip_ratio": waist_to_hip,
        },
        "inputs_used": {
            "sex": sex_norm,
            "age": age,
            "height_cm": height_cm,
            "weight_kg": weight_kg,
            "cv_navy_raw_pct": navy_est.body_fat_pct,
            "bmi_raw_pct": bmi_est.body_fat_pct,
        },
        "integrity": integrity,
    }
