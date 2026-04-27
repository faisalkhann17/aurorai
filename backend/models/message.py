from pydantic import BaseModel
from datetime import datetime


class SendMessageRequest(BaseModel):
    content: str
    channel_id: str
    parent_message_id: str | None = None  # for thread replies


class UpdateMessageRequest(BaseModel):
    content: str


class Message(BaseModel):
    id: str
    content: str
    channel_id: str
    user_id: str
    parent_message_id: str | None = None
    is_edited: bool = False
    created_at: datetime | None = None
    updated_at: datetime | None = None
    sender: dict | None = None   # joined profile data


class PaginatedMessages(BaseModel):
    data: list[Message]
    total: int
    page: int
    page_size: int
    has_more: bool
