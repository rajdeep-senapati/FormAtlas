import pytest

from app.services.body_fat_service import (
    estimate_body_fat_bmi,
    estimate_body_fat_navy,
    inspect_photo_integrity,
)


def test_navy_body_fat_male_reference():
    res = estimate_body_fat_navy(
        sex="male",
        height_cm=178,
        waist_cm=85,
        neck_cm=38,
        weight_kg=75,
    )
    assert 15.0 <= res.body_fat_pct <= 18.5
    assert res.lean_mass_kg is not None and res.fat_mass_kg is not None
    assert round(res.lean_mass_kg + res.fat_mass_kg, 1) == 75.0
    assert res.category in ("Athletes", "Fitness")
    assert "Navy" in res.method


def test_navy_body_fat_female_reference():
    res = estimate_body_fat_navy(
        sex="female",
        height_cm=165,
        waist_cm=72,
        neck_cm=32,
        hip_cm=96,
        weight_kg=60,
    )
    assert 22.0 <= res.body_fat_pct <= 28.0
    assert res.lean_mass_kg is not None and res.fat_mass_kg is not None
    assert round(res.lean_mass_kg + res.fat_mass_kg, 1) == 60.0
    assert res.category in ("Fitness", "Average")


def test_navy_invalid_inputs_rejected():
    with pytest.raises(ValueError):
        estimate_body_fat_navy(sex="male", height_cm=178, waist_cm=36, neck_cm=38)

    with pytest.raises(ValueError):
        estimate_body_fat_navy(sex="female", height_cm=165, waist_cm=72, neck_cm=32)

    with pytest.raises(ValueError):
        estimate_body_fat_navy(sex="other", height_cm=170, waist_cm=80, neck_cm=36)


def test_bmi_body_fat_fallback():
    res = estimate_body_fat_bmi(sex="male", age=25, height_cm=175, weight_kg=72)
    assert 10.0 <= res.body_fat_pct <= 28.0
    assert res.inputs_used["bmi"] == 23.5
    assert "Fallback" in res.method


def test_photo_integrity_duplicate_detection():
    bytes_a = b"fake-image-bytes-day-1"
    bytes_b = b"fake-image-bytes-day-30"

    check_1 = inspect_photo_integrity(bytes_a, set())
    assert check_1["is_duplicate_upload"] is False
    assert check_1["size_bytes"] == len(bytes_a)

    check_dup = inspect_photo_integrity(bytes_a, {check_1["sha256"]})
    assert check_dup["is_duplicate_upload"] is True

    check_new = inspect_photo_integrity(bytes_b, {check_1["sha256"]})
    assert check_new["is_duplicate_upload"] is False


def test_admin_body_fat_and_photos_rbac(monkeypatch):
    import time
    from datetime import datetime, timezone
    from fastapi.testclient import TestClient
    import jwt

    from app.core.config import settings
    from app.database.supabase import get_supabase_client
    from app.main import app

    secret = "test-only-jwt-secret-never-use-in-prod-32chars"
    monkeypatch.setattr(settings, "supabase_url", "")
    monkeypatch.setattr(settings, "supabase_jwt_secret", secret)

    class _Query:
        def __init__(self, store: dict, table: str):
            self.store = store
            self.table = table
            self.filters: list[tuple[str, object]] = []
            self.insert_data: dict | None = None

        def select(self, *_args):
            return self

        def eq(self, k: str, v: object):
            self.filters.append((k, v))
            return self

        def is_(self, k: str, v: object):
            if v == "null":
                self.filters.append((k, None))
            return self

        def order(self, *_args, **_kwargs):
            return self

        def limit(self, *_args):
            return self

        def insert(self, payload: dict):
            self.insert_data = payload
            return self

        def execute(self):
            rows = self.store.setdefault(self.table, [])
            if self.insert_data is not None:
                row = {"id": f"{self.table}-{len(rows)+1}", "created_at": datetime.now(timezone.utc).isoformat(), **self.insert_data}
                rows.append(row)
                return type("R", (), {"data": [row]})()
            matched = [r for r in rows if all(r.get(k) == v for k, v in self.filters)]
            return type("R", (), {"data": matched})()

    class _DB:
        def __init__(self):
            self.store: dict[str, list[dict]] = {
                "user_roles": [{"user_id": "admin-1", "role": "owner"}],
                "progress_photos": [
                    {
                        "id": "photo-1",
                        "user_id": "user-1",
                        "date_iso": "2026-12-20",
                        "storage_path": "user-1/abc.jpg",
                        "note": "Start",
                        "consent_accepted_at": "2026-12-20T00:00:00Z",
                        "created_at": "2026-12-20T00:00:00Z",
                    }
                ],
            }

            class _AuthAdmin:
                @staticmethod
                def list_users():
                    return []

            class _Auth:
                admin = _AuthAdmin()

            class _Bucket:
                @staticmethod
                def create_signed_url(path: str, ttl: int):
                    return {"signedURL": f"https://example.invalid/{path}?ttl={ttl}"}

            class _Storage:
                @staticmethod
                def from_(_bucket: str):
                    return _Bucket()

            self.auth = _Auth()
            self.storage = _Storage()

        def table(self, name: str):
            return _Query(self.store, name)

    def tok(uid: str) -> str:
        return jwt.encode(
            {"sub": uid, "aud": "authenticated", "exp": int(time.time()) + 3600},
            secret,
            algorithm="HS256",
        )

    fake_db = _DB()
    app.dependency_overrides[get_supabase_client] = lambda: fake_db
    try:
        with TestClient(app) as tc:
            user_hdr = {"Authorization": f"Bearer {tok('user-1')}"}
            admin_hdr = {"Authorization": f"Bearer {tok('admin-1')}"}

            # Regular user can calculate their own body fat
            calc = tc.post(
                "/api/v1/progress/body-fat",
                headers=user_hdr,
                json={"sex": "male", "age": 24, "height_cm": 178, "weight_kg": 75, "waist_cm": 85, "neck_cm": 38},
            )
            assert calc.status_code == 200
            assert "Navy" in calc.json()["method"]

            # Regular user blocked from admin body-fat tester and admin photos
            assert tc.post(
                "/api/v1/admin/body-fat/test",
                headers=user_hdr,
                json={"sex": "male", "age": 24, "height_cm": 178, "weight_kg": 75},
            ).status_code == 403
            assert tc.get("/api/v1/admin/photos", headers=user_hdr).status_code == 403

            # Admin succeeds and logs an audit entry
            adm_test = tc.post(
                "/api/v1/admin/body-fat/test",
                headers=admin_hdr,
                json={"sex": "female", "age": 26, "height_cm": 165, "weight_kg": 60, "waist_cm": 72, "neck_cm": 32, "hip_cm": 96},
            )
            assert adm_test.status_code == 200
            assert adm_test.json()["navy_estimate"] is not None
            assert adm_test.json()["bmi_fallback"] is not None

            adm_photos = tc.get("/api/v1/admin/photos", headers=admin_hdr)
            assert adm_photos.status_code == 200
            assert len(adm_photos.json()) == 1
            assert adm_photos.json()[0]["signed_url"].startswith("https://example.invalid/user-1/abc.jpg")
            assert any(a["action"] == "admin_reviewed_progress_photos" for a in fake_db.store.get("audit_logs", []))
    finally:
        app.dependency_overrides.clear()


def test_opencv_photo_body_fat_silhouette_and_invalid_fallback():
    import cv2
    import numpy as np
    from app.services.photo_body_fat_service import estimate_body_fat_from_photo

    # Build a synthetic front-facing silhouette on a light background
    img = np.full((600, 320, 3), 235, dtype=np.uint8)
    # Head
    cv2.circle(img, (160, 85), 32, (40, 45, 55), -1)
    # Neck
    cv2.rectangle(img, (144, 115), (176, 145), (40, 45, 55), -1)
    # Torso (shoulders wider than waist)
    torso = np.array([[100, 150], [220, 150], [198, 290], [122, 290]], dtype=np.int32)
    cv2.fillPoly(img, [torso], (35, 40, 50))
    # Hips & legs
    cv2.rectangle(img, (118, 290), (202, 345), (35, 40, 50), -1)
    cv2.rectangle(img, (124, 345), (154, 540), (35, 40, 50), -1)
    cv2.rectangle(img, (166, 345), (196, 540), (35, 40, 50), -1)

    ok, encoded = cv2.imencode(".jpg", img)
    assert ok
    res = estimate_body_fat_from_photo(
        content=encoded.tobytes(),
        sex="male",
        age=25,
        height_cm=178,
        weight_kg=75,
    )
    assert 4.0 <= res["body_fat_pct"] <= 55.0
    assert res["range_low_pct"] < res["body_fat_pct"] < res["range_high_pct"]
    assert res["quality_checks"]["readable"] is True
    assert res["integrity"]["sha256"]

    # Invalid bytes fall back gracefully to Deurenberg BMI
    bad = estimate_body_fat_from_photo(
        content=b"not-an-image",
        sex="female",
        age=26,
        height_cm=165,
        weight_kg=60,
    )
    assert bad["quality_checks"]["readable"] is False
    assert "Fallback" in bad["method"]
    assert bad["confidence_level"] == "low"
