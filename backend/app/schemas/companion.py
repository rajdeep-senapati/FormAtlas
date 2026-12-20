from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str
    groq_configured: bool
    supabase_configured: bool


class CreateConversationRequest(BaseModel):
    title: str = Field(default="Fitness Companion Chat", min_length=1, max_length=120)


class ConversationSummary(BaseModel):
    id: str
    title: str
    created_at: datetime
    updated_at: datetime


class MessageRecord(BaseModel):
    id: str
    conversation_id: str
    role: Literal["user", "assistant"]
    content: str
    created_at: datetime


class ChatRequest(BaseModel):
    conversation_id: str | None = None
    message: str = Field(min_length=1, max_length=500)


class ChatResponse(BaseModel):
    conversation_id: str
    user_message: MessageRecord
    assistant_message: MessageRecord
    model: str
    blocked_by_permission: bool = False
    remaining_quota: int
