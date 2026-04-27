from pydantic import BaseModel
from datetime import datetime
from enum import Enum


class ChannelType(str, Enum):
    public = "public"
    private = "private"
    direct = "direct"


class CreateChannelRequest(BaseModel):
    name: str
    description: str | None = None
    type: ChannelType = ChannelType.public


class UpdateChannelRequest(BaseModel):
    name: str | None = None
    description: str | None = None


class Channel(BaseModel):
    id: str
    name: str
    description: str | None = None
    type: ChannelType
    created_by: str
    created_at: datetime | None = None
    updated_at: datetime | None = None
    member_count: int | None = None


class AddMemberRequest(BaseModel):
    user_id: str


class DirectMessageRequest(BaseModel):
    recipient_id: str
