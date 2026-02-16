from typing import List, Optional
from uuid import UUID
from pydantic import BaseModel, Field
from datetime import datetime

class ChatMessage(BaseModel):
    role: str # 'user' or 'assistant'
    content: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class ChatRequest(BaseModel):
    message: str
    history: List[ChatMessage] = []
    limit: int = 5 # Number of relevant notes to retrieve
    category_id: Optional[UUID] = None

class ChatSource(BaseModel):
    id: UUID
    title: str | None
    snippet: str
    score: float

class ChatResponse(BaseModel):
    answer: str
    sources: List[ChatSource]
