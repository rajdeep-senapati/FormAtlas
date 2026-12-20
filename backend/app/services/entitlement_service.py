from dataclasses import dataclass
from datetime import datetime, timezone
from fastapi import Depends, HTTPException, status
from supabase import Client

from app.core.security import AuthenticatedUser, get_current_user
from app.database.supabase import get_supabase_client


@dataclass(frozen=True)
class EntitlementStatus:
    tier: str  # "free" | "pro"
    source: str | None
    expires_at: str | None
    can_regenerate_plans: bool


def get_active_entitlement(db: Client, user_id: str) -> EntitlementStatus:
    """
    Resolves user subscription tier strictly from the trusted `entitlements` table.
    Checks revocation and expiry timestamps server-side.
    Never trusts frontend state or JWT app_metadata claims.
    """
    now_iso = datetime.now(timezone.utc).isoformat()
    try:
        res = (
            db.table("entitlements")
            .select("tier, source, expires_at, revoked_at")
            .eq("user_id", user_id)
            .is_("revoked_at", "null")
            .order("created_at", desc=True)
            .limit(20)
            .execute()
        )
    except Exception:
        return EntitlementStatus(
            tier="free",
            source=None,
            expires_at=None,
            can_regenerate_plans=False,
        )

    for row in res.data or []:
        if row.get("revoked_at"):
            continue
        expires_at = row.get("expires_at")
        if expires_at and str(expires_at) <= now_iso:
            continue
        if row.get("tier") == "pro":
            return EntitlementStatus(
                tier="pro",
                source=row.get("source"),
                expires_at=str(expires_at) if expires_at else None,
                can_regenerate_plans=True,
            )

    return EntitlementStatus(
        tier="free",
        source=None,
        expires_at=None,
        can_regenerate_plans=False,
    )


def get_user_role(db: Client, user_id: str) -> str:
    """
    Reads RBAC role strictly from `user_roles` table.
    Admin-granted Pro NEVER automatically grants admin privileges.
    """
    try:
        res = (
            db.table("user_roles")
            .select("role")
            .eq("user_id", user_id)
            .limit(1)
            .execute()
        )
        if res.data:
            role = res.data[0].get("role", "user")
            if role in ("user", "admin", "owner"):
                return role
    except Exception:
        pass
    return "user"


async def require_admin(
    user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
) -> AuthenticatedUser:
    role = get_user_role(db, user.user_id)
    if role not in ("admin", "owner"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator role required.",
        )
    return user
