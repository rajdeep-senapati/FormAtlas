import re
import time
from fastapi import APIRouter, Depends
from supabase import Client

from app.core.config import settings
from app.core.security import AuthenticatedUser, get_current_user
from app.database.supabase import get_supabase_client
from app.schemas.companion import (
    ChatRequest,
    ChatResponse,
    ConversationSummary,
    CreateConversationRequest,
    HealthResponse,
    MessageRecord,
)
from app.services.audit_service import log_ai_usage
from app.services.context_service import fetch_user_context
from app.services.conversation_service import (
    create_conversation,
    delete_conversation,
    get_messages,
    list_conversations,
    save_message,
)
from app.services.entitlement_service import get_active_entitlement
from app.services.groq_service import check_and_consume_quota, generate_groq_reply

router = APIRouter()

FITNESS_ALLOW_KEYWORDS = (
    "workout", "exercise", "train", "training", "gym", "muscle", "strength",
    "hypertrophy", "cardio", "stamina", "fat loss", "weight", "cut", "bulk",
    "recomp", "set", "sets", "rep", "reps", "rest", "form", "cue", "posture",
    "squat", "deadlift", "bench", "press", "row", "pull", "push", "lunge",
    "plank", "core", "chest", "back", "leg", "legs", "arm", "arms", "bicep",
    "tricep", "shoulder", "glute", "hamstring", "quad", "calf", "calves",
    "anatomy", "injury", "pain", "stretch", "mobility", "warmup", "recovery",
    "sleep", "fatigue", "soreness", "diet", "nutrition", "meal", "food", "eat",
    "protein", "carb", "fat", "calorie", "kcal", "macro", "budget", "rupee",
    "inr", "vegetarian", "vegan", "eggetarian", "paneer", "chicken", "egg",
    "oats", "dal", "rice", "chapati", "roti", "soya", "tofu", "fish", "banana",
    "peanut", "yogurt", "curd", "swap", "substitute", "hydration", "water",
    "supplement", "creatine", "whey", "progress", "bmi", "waist", "photo",
    "plan", "schedule", "split", "routine", "formatlas", "onboarding", "pro",
    "hi", "hello", "hey", "thanks", "thank you", "help", "short", "shorter",
    "busy", "quick", "minutes", "min", "today", "tomorrow", "week",
)

MATH_PATTERN = re.compile(r"^\s*(?:what\s+is\s+)?\d+\s*[\+\-\*/x×÷\^]\s*\d+", re.IGNORECASE)
OFF_TOPIC_KEYWORDS = (
    "python", "javascript", "java ", "c++", "code ", "programming", "sql",
    "capital of", "president", "election", "politics", "weather", "movie",
    "song", "cricket", "football score", "stock market", "crypto", "bitcoin",
    "homework", "essay", "translate", "joke", "riddle", "recipe for cake",
)


def is_fitness_related(message: str) -> bool:
    """
    Strict deterministic API-level guardrail.
    Rejects math, coding, trivia, and off-topic prompts BEFORE calling Groq.
    """
    lower = message.lower().strip()
    if MATH_PATTERN.search(lower):
        return False
    if any(bad in lower for bad in OFF_TOPIC_KEYWORDS):
        return False
    # Exact short greeting check
    if re.fullmatch(r"(hi|hello|hey|yo|good\s+(morning|afternoon|evening)|thanks|thank\s+you)[!.\s]*", lower):
        return True
    return any(kw in lower for kw in FITNESS_ALLOW_KEYWORDS)

MUTATION_PATTERNS = (
    "generate a new",
    "new workout plan",
    "new nutrition plan",
    "new meal plan",
    "replace my plan",
    "modify my plan",
    "change my plan",
    "edit my plan",
    "update my onboarding",
    "change my onboarding",
    "delete my progress",
    "modify progress",
    "regenerate",
)


def is_permanent_mutation_request(message: str) -> bool:
    lower = message.lower()
    return any(pattern in lower for pattern in MUTATION_PATTERNS)


@router.get("/health", response_model=HealthResponse, tags=["Health"])
async def health_check() -> HealthResponse:
    return HealthResponse(
        status="ok",
        groq_configured=bool(settings.groq_api_key),
        supabase_configured=bool(
            settings.supabase_url and settings.supabase_service_role_key
        ),
    )


@router.get(
    "/api/v1/companion/conversations",
    response_model=list[ConversationSummary],
    tags=["Companion"],
)
async def get_user_conversations(
    user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
) -> list[ConversationSummary]:
    return list_conversations(db, user.user_id)


@router.post(
    "/api/v1/companion/conversations",
    response_model=ConversationSummary,
    tags=["Companion"],
)
async def create_user_conversation(
    body: CreateConversationRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
) -> ConversationSummary:
    return create_conversation(db, user.user_id, body.title)


@router.get(
    "/api/v1/companion/conversations/{conversation_id}/messages",
    response_model=list[MessageRecord],
    tags=["Companion"],
)
async def get_conversation_messages(
    conversation_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
) -> list[MessageRecord]:
    return get_messages(db, conversation_id, user.user_id)


@router.delete(
    "/api/v1/companion/conversations/{conversation_id}",
    tags=["Companion"],
)
async def remove_conversation(
    conversation_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
) -> dict:
    delete_conversation(db, conversation_id, user.user_id)
    return {"deleted": True, "id": conversation_id}


@router.post(
    "/api/v1/companion/chat",
    response_model=ChatResponse,
    tags=["Companion"],
)
async def chat_with_companion(
    body: ChatRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Client = Depends(get_supabase_client),
) -> ChatResponse:
    remaining_quota = check_and_consume_quota(user.user_id)

    conversation_id = body.conversation_id
    if not conversation_id:
        created = create_conversation(
            db, user.user_id, body.message[:60].strip() or "Fitness Companion"
        )
        conversation_id = created.id

    user_msg = save_message(
        db, conversation_id, user.user_id, "user", body.message
    )

    if not is_fitness_related(body.message):
        guard_text = (
            "I am the FormAtlas AI Fitness Coach. I can only help with your workout plan, "
            "exercises, anatomy, nutrition, diet budget, recovery, and fitness progress. "
            "Please ask a fitness or nutrition question."
        )
        log_ai_usage(
            db,
            user_id=user.user_id,
            model="api-topic-guard",
            handled_without_llm=True,
        )
        assistant_msg = save_message(
            db, conversation_id, user.user_id, "assistant", guard_text
        )
        return ChatResponse(
            conversation_id=conversation_id,
            user_message=user_msg,
            assistant_message=assistant_msg,
            model="api-topic-guard",
            blocked_by_permission=True,
            remaining_quota=remaining_quota,
        )

    if is_permanent_mutation_request(body.message):
        entitlement = get_active_entitlement(db, user.user_id)
        tier_note = (
            "Your account is on the Free tier; generating or regenerating personalised plans is a Pro subscription feature."
            if entitlement.tier == "free"
            else "Plan regeneration must be triggered through the dedicated plan-generation flow, not the read-only companion."
        )
        refusal_text = (
            "I am a read-only assistant and cannot permanently modify your workout plan, "
            "nutrition plan, onboarding answers, or progress records. "
            f"{tier_note}"
        )
        log_ai_usage(
            db,
            user_id=user.user_id,
            model="server-policy-guard",
            handled_without_llm=True,
        )
        assistant_msg = save_message(
            db, conversation_id, user.user_id, "assistant", refusal_text
        )
        return ChatResponse(
            conversation_id=conversation_id,
            user_message=user_msg,
            assistant_message=assistant_msg,
            model="server-policy-guard",
            blocked_by_permission=True,
            remaining_quota=remaining_quota,
        )

    history_records = get_messages(db, conversation_id, user.user_id)
    history = [
        {"role": m.role, "content": m.content}
        for m in history_records[:-1]
    ]
    context_summary = fetch_user_context(db, user.user_id, body.message)

    t0 = time.perf_counter()
    reply_text, model_used = generate_groq_reply(
        user_message=body.message,
        context_summary=context_summary,
        history=history,
    )
    latency_ms = round((time.perf_counter() - t0) * 1000)
    log_ai_usage(
        db,
        user_id=user.user_id,
        model=model_used,
        handled_without_llm=False,
        latency_ms=latency_ms,
    )

    assistant_msg = save_message(
        db, conversation_id, user.user_id, "assistant", reply_text
    )

    return ChatResponse(
        conversation_id=conversation_id,
        user_message=user_msg,
        assistant_message=assistant_msg,
        model=model_used,
        blocked_by_permission=False,
        remaining_quota=remaining_quota,
    )
