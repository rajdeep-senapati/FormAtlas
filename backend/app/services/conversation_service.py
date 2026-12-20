from fastapi import HTTPException, status
from supabase import Client

from app.schemas.companion import ConversationSummary, MessageRecord


def list_conversations(db: Client, user_id: str) -> list[ConversationSummary]:
    res = (
        db.table("conversations")
        .select("id, title, created_at, updated_at")
        .eq("user_id", user_id)
        .order("updated_at", desc=True)
        .limit(20)
        .execute()
    )
    return [ConversationSummary(**row) for row in (res.data or [])]


def create_conversation(
    db: Client, user_id: str, title: str
) -> ConversationSummary:
    res = (
        db.table("conversations")
        .insert({"user_id": user_id, "title": title})
        .execute()
    )
    if not res.data:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create conversation.",
        )
    return ConversationSummary(**res.data[0])


def verify_conversation_ownership(
    db: Client, conversation_id: str, user_id: str
) -> None:
    res = (
        db.table("conversations")
        .select("id")
        .eq("id", conversation_id)
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )
    if not res.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found or access denied.",
        )


def get_messages(
    db: Client, conversation_id: str, user_id: str
) -> list[MessageRecord]:
    verify_conversation_ownership(db, conversation_id, user_id)
    res = (
        db.table("messages")
        .select("id, conversation_id, role, content, created_at")
        .eq("conversation_id", conversation_id)
        .eq("user_id", user_id)
        .order("created_at", desc=False)
        .limit(100)
        .execute()
    )
    return [MessageRecord(**row) for row in (res.data or [])]


def delete_conversation(
    db: Client, conversation_id: str, user_id: str
) -> None:
    verify_conversation_ownership(db, conversation_id, user_id)
    db.table("messages").delete().eq("conversation_id", conversation_id).eq(
        "user_id", user_id
    ).execute()
    db.table("conversations").delete().eq("id", conversation_id).eq(
        "user_id", user_id
    ).execute()


def prune_old_messages(
    db: Client, conversation_id: str, user_id: str, max_keep: int = 20
) -> None:
    """
    Keeps database footprint lean for Supabase Free Tier by retaining
    the most recent `max_keep` messages in a conversation.
    """
    try:
        res = (
            db.table("messages")
            .select("id")
            .eq("conversation_id", conversation_id)
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .limit(max_keep + 20)
            .execute()
        )
        rows = res.data or []
        if len(rows) > max_keep:
            stale_ids = [r["id"] for r in rows[max_keep:]]
            for mid in stale_ids:
                db.table("messages").delete().eq("id", mid).eq(
                    "user_id", user_id
                ).execute()
    except Exception:
        pass


def save_message(
    db: Client,
    conversation_id: str,
    user_id: str,
    role: str,
    content: str,
) -> MessageRecord:
    verify_conversation_ownership(db, conversation_id, user_id)
    res = (
        db.table("messages")
        .insert(
            {
                "conversation_id": conversation_id,
                "user_id": user_id,
                "role": role,
                "content": content,
            }
        )
        .execute()
    )
    if not res.data:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to persist message.",
        )
    prune_old_messages(db, conversation_id, user_id, max_keep=20)
    return MessageRecord(**res.data[0])
