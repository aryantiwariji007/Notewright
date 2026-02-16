
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field, HttpUrl
from datetime import datetime

class WebhookCreate(BaseModel):
    url: str # Pydantic v2 url is validated but often used as str in backend
    events: list[str]
    description: str | None = None
    is_active: bool = True
    secret: str | None = None
    headers: dict | None = None

    model_config = ConfigDict(from_attributes=True)

class WebhookUpdate(BaseModel):
    url: str | None = None
    events: list[str] | None = None
    description: str | None = None
    is_active: bool | None = None
    secret: str | None = None
    headers: dict | None = None

class WebhookResponse(BaseModel):
    id: UUID
    url: str
    events: list[str]
    description: str | None
    is_active: bool
    secret: str | None
    headers: dict | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
