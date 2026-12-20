from dataclasses import asdict, dataclass
import hashlib
import math


@dataclass(frozen=True)
class BodyFatEstimate:
    body_fat_pct: float
    lean_mass_kg: float | None
    fat_mass_kg: float | None
    category: str
    method: str
    confidence_note: str
    inputs_used: dict

    def to_dict(self) -> dict:
        return asdict(self)


def _classify_body_fat(sex: str, pct: float) -> str:
    """ACE (American Council on Exercise) general body fat ranges."""
    if sex == "female":
        if pct < 14:
            return "Essential Fat"
        if pct < 21:
            return "Athletes"
        if pct < 25:
            return "Fitness"
        if pct < 32:
            return "Average"
        return "Above Average"
    else:
        if pct < 6:
            return "Essential Fat"
        if pct < 14:
            return "Athletes"
        if pct < 18:
            return "Fitness"
        if pct < 25:
            return "Average"
        return "Above Average"


def estimate_body_fat_navy(
    sex: str,
    height_cm: float,
    waist_cm: float,
    neck_cm: float,
    hip_cm: float | None = None,
    weight_kg: float | None = None,
) -> BodyFatEstimate:
    """
    Deterministic U.S. Navy Circumference Method (Hodgdon & Beckett, 1984).
    Typical standard error: ~3-4% vs hydrostatic weighing.
    """
    sex_norm = sex.lower().strip()
    if sex_norm not in ("male", "female"):
        raise ValueError("sex must be 'male' or 'female'.")
    if height_cm < 100 or height_cm > 250:
        raise ValueError("height_cm must be between 100 and 250.")
    if neck_cm < 20 or neck_cm > 70:
        raise ValueError("neck_cm must be between 20 and 70.")
    if waist_cm < 40 or waist_cm > 220:
        raise ValueError("waist_cm must be between 40 and 220.")

    if sex_norm == "male":
        diff = waist_cm - neck_cm
        if diff <= 0:
            raise ValueError("waist_cm must be greater than neck_cm for male estimate.")
        bf = (
            495.0
            / (
                1.0324
                - 0.19077 * math.log10(diff)
                + 0.15456 * math.log10(height_cm)
            )
            - 450.0
        )
        inputs_used = {
            "sex": "male",
            "height_cm": height_cm,
            "waist_cm": waist_cm,
            "neck_cm": neck_cm,
        }
    else:
        if hip_cm is None or hip_cm < 50 or hip_cm > 220:
            raise ValueError("hip_cm (50-220) is required for female Navy estimate.")
        diff = waist_cm + hip_cm - neck_cm
        if diff <= 0:
            raise ValueError("waist_cm + hip_cm must be greater than neck_cm.")
        bf = (
            495.0
            / (
                1.29579
                - 0.35004 * math.log10(diff)
                + 0.22100 * math.log10(height_cm)
            )
            - 450.0
        )
        inputs_used = {
            "sex": "female",
            "height_cm": height_cm,
            "waist_cm": waist_cm,
            "neck_cm": neck_cm,
            "hip_cm": hip_cm,
        }

    bf_pct = round(max(3.0, min(60.0, bf)), 1)
    fat_mass = round(weight_kg * (bf_pct / 100.0), 1) if weight_kg and weight_kg > 0 else None
    lean_mass = round(weight_kg - fat_mass, 1) if fat_mass is not None and weight_kg else None

    return BodyFatEstimate(
        body_fat_pct=bf_pct,
        lean_mass_kg=lean_mass,
        fat_mass_kg=fat_mass,
        category=_classify_body_fat(sex_norm, bf_pct),
        method="U.S. Navy Circumference Formula",
        confidence_note="Validated tape-measurement estimate (~3–4% typical margin of error). More reliable than estimating from a 2D photo.",
        inputs_used=inputs_used,
    )


def estimate_body_fat_bmi(
    sex: str,
    age: int,
    height_cm: float,
    weight_kg: float,
) -> BodyFatEstimate:
    """
    Deterministic Deurenberg BMI-based fallback estimate (when tape measurements are missing).
    Coarse statistical screening estimate (~5-8% margin of error).
    """
    sex_norm = sex.lower().strip()
    if sex_norm not in ("male", "female"):
        raise ValueError("sex must be 'male' or 'female'.")
    if height_cm < 100 or height_cm > 250 or weight_kg < 25 or weight_kg > 350:
        raise ValueError("Invalid height or weight range.")
    if age < 13 or age > 120:
        raise ValueError("age must be between 13 and 120.")

    height_m = height_cm / 100.0
    bmi = weight_kg / (height_m * height_m)
    sex_factor = 1.0 if sex_norm == "male" else 0.0
    bf = (1.20 * bmi) + (0.23 * age) - (10.8 * sex_factor) - 5.4
    bf_pct = round(max(4.0, min(60.0, bf)), 1)
    fat_mass = round(weight_kg * (bf_pct / 100.0), 1)
    lean_mass = round(weight_kg - fat_mass, 1)

    return BodyFatEstimate(
        body_fat_pct=bf_pct,
        lean_mass_kg=lean_mass,
        fat_mass_kg=fat_mass,
        category=_classify_body_fat(sex_norm, bf_pct),
        method="Deurenberg BMI Estimate (Fallback)",
        confidence_note="Rough estimate (~5–8% margin of error) because neck/waist measurements were not provided. Photos are used as visual references only.",
        inputs_used={
            "sex": sex_norm,
            "age": age,
            "height_cm": height_cm,
            "weight_kg": weight_kg,
            "bmi": round(bmi, 1),
        },
    )


def inspect_photo_integrity(content: bytes, existing_hashes: set[str] | None = None) -> dict:
    """
    Computes deterministic SHA-256 fingerprint and size check on uploaded photo bytes
    to help Admin verify whether a newly uploaded photo is genuinely different
    from a previously uploaded photo (never claims to read body fat from pixels).
    """
    sha256 = hashlib.sha256(content).hexdigest()
    is_duplicate = sha256 in (existing_hashes or set())
    return {
        "sha256": sha256,
        "size_bytes": len(content),
        "is_duplicate_upload": is_duplicate,
        "verification_note": (
            "Warning: identical image bytes match an earlier upload."
            if is_duplicate
            else "Unique image file verified (SHA-256)."
        ),
    }
