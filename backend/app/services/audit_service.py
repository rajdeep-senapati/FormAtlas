from supabase import Client


def log_audit_event(
    db: Client,
    actor_user_id: str | None,
    action: str,
    target_user_id: str | None = None,
    metadata: dict | None = None,
) -> None:
    try:
        db.table("audit_logs").insert(
            {
                "actor_user_id": actor_user_id,
                "target_user_id": target_user_id,
                "action": action,
                "metadata": metadata or {},
            }
        ).execute()
    except Exception:
        pass


def log_engine_trace(
    db: Client,
    user_id: str,
    engine: str,
    summary: dict,
) -> None:
    try:
        db.table("engine_traces").insert(
            {
                "user_id": user_id,
                "engine": engine,
                "summary": summary,
            }
        ).execute()
    except Exception:
        pass


def log_ai_usage(
    db: Client,
    user_id: str | None,
    model: str,
    handled_without_llm: bool,
    prompt_tokens: int = 0,
    completion_tokens: int = 0,
    latency_ms: int = 0,
    estimated_cost_usd: float = 0.0,
    error_code: str | None = None,
) -> None:
    try:
        db.table("ai_usage_logs").insert(
            {
                "user_id": user_id,
                "model": model,
                "handled_without_llm": handled_without_llm,
                "prompt_tokens": prompt_tokens,
                "completion_tokens": completion_tokens,
                "latency_ms": latency_ms,
                "estimated_cost_usd": estimated_cost_usd,
                "error_code": error_code,
            }
        ).execute()
    except Exception:
        pass
