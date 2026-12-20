import re
import time
from fastapi import HTTPException, status
from groq import APITimeoutError, Groq, RateLimitError

from app.core.config import settings

_quota_store: dict[str, dict] = {}
_WINDOW_SECONDS = 60.0


def clean_ai_output(raw: str) -> str:
    """
    Deterministically strips markdown symbols (**, *, #, backticks)
    so responses always render cleanly as natural plain text.
    """
    text = raw.strip()
    text = re.sub(r"```[\s\S]*?```", "", text)
    text = re.sub(r"^#{1,6}\s*", "", text, flags=re.MULTILINE)
    text = re.sub(r"\*\*(.*?)\*\*", r"\1", text)
    text = re.sub(r"__(.*?)__", r"\1", text)
    text = re.sub(r"(?<!\w)\*(?!\s)(.*?)(?<!\s)\*(?!\w)", r"\1", text)
    text = re.sub(r"^\s*\*\s+", "- ", text, flags=re.MULTILINE)
    text = text.replace("**", "").replace("`", "")
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def check_and_consume_quota(user_id: str) -> int:
    now = time.time()
    record = _quota_store.setdefault(
        user_id, {"count": 0, "timestamps": []}
    )
    record["timestamps"] = [
        ts for ts in record["timestamps"] if now - ts < _WINDOW_SECONDS
    ]

    if (
        record["count"] >= settings.companion_daily_quota
        or len(record["timestamps"]) >= settings.companion_rate_limit_per_minute
    ):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Rate limit or daily usage quota exceeded. Please try again later.",
        )

    record["count"] += 1
    record["timestamps"].append(now)
    return max(0, settings.companion_daily_quota - record["count"])


def generate_groq_reply(
    user_message: str,
    context_summary: str,
    history: list[dict[str, str]],
) -> tuple[str, str]:
    if not settings.groq_api_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Groq AI is not configured on the server (missing GROQ_API_KEY).",
        )

    system_prompt = "\n".join(
        [
            "You are FormAtlas AI Fitness Coach, a read-only personal fitness and nutrition assistant.",
            "STRICT FORMATTING RULES:",
            "- Respond in clean, concise, friendly plain text ONLY.",
            "- NEVER use asterisks (* or **), hashtags (#), markdown headings, or code blocks.",
            "- Use simple dashes (-) or numbered lines when listing items.",
            "",
            "STRICT SCOPE & PERMISSION RULES:",
            "1. Only answer questions related to fitness, workouts, exercises, muscles, anatomy, nutrition, diet, food budgets, recovery, sleep, progress tracking, or the user's FormAtlas plans.",
            "2. Refuse off-topic requests (math like 3+2, coding, trivia, politics, general chat) politely and redirect to fitness.",
            "3. You CANNOT permanently modify workout plans, nutrition plans, onboarding data, or progress records.",
            "4. Never invent user progress, weights, or completed workouts. If data is missing, state that it is unavailable.",
            "5. Distinguish general fitness guidance from personalised plan details.",
            "",
            "USER CONTEXT:",
            context_summary,
        ]
    )

    messages = [{"role": "system", "content": system_prompt}]
    messages.extend(history[-6:])
    messages.append({"role": "user", "content": user_message})

    client = Groq(
        api_key=settings.groq_api_key,
        timeout=settings.groq_timeout_seconds,
    )

    try:
        completion = client.chat.completions.create(
            model=settings.groq_model,
            messages=messages,  # type: ignore[arg-type]
            max_tokens=settings.groq_max_tokens,
            temperature=0.3,
        )
    except RateLimitError as exc:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="AI provider rate limit reached. Please wait a moment.",
        ) from exc
    except APITimeoutError as exc:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="AI provider timed out. Please try again.",
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI provider error. Please try again later.",
        ) from exc

    content = completion.choices[0].message.content if completion.choices else None
    if not content:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI provider returned an empty response.",
        )

    return clean_ai_output(content), completion.model or settings.groq_model
