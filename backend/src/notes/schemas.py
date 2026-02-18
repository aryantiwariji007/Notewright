from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

from src.notes.models import (
    ActionItemPriority,
    ActionItemStatus,
    NoteType,
    ProcessingStatus,
    SourceType,
)
from src.shared.schemas import BaseSchema, PaginatedResponse
from src.categories.schemas import CategoryRead


# ================== Action Items ==================


class ActionItemBase(BaseModel):
    """Base action item fields."""

    content: str
    assignee: str | None = None
    due_date: datetime | None = None
    priority: ActionItemPriority = ActionItemPriority.MEDIUM



class ActionItemCreate(ActionItemBase):
    """Schema for creating an action item."""

    note_id: UUID


class ActionItemUpdate(BaseModel):
    """Schema for updating an action item."""

    content: str | None = None
    assignee: str | None = None
    due_date: datetime | None = None
    priority: ActionItemPriority | None = None
    status: ActionItemStatus | None = None


class ActionItemResponse(BaseSchema):
    """Action item response schema."""

    id: UUID
    note_id: UUID
    content: str
    assignee: str | None
    due_date: datetime | None
    priority: str
    status: str
    extracted_at: datetime
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime
    note_id: UUID


class PaginatedActionItemsResponse(PaginatedResponse[ActionItemResponse]):
    """Response schema for paginated action items."""
    pass


# ================== Note Media ==================


class NoteMediaResponse(BaseSchema):
    """Note media response schema."""

    id: UUID
    note_id: UUID
    media_type: str
    file_path: str
    file_size: int | None
    mime_type: str | None
    width: int | None
    height: int | None
    duration_seconds: int | None
    transcription: str | None
    created_at: datetime


# ================== Notes ==================


class OutputPreferences(BaseModel):
    """Preferences for what to extract from notes."""

    action_items: bool = True
    reminders: bool = True
    key_information: bool = True


class NoteCreate(BaseModel):
    """Schema for creating a note from text."""

    content: str = Field(..., min_length=1)
    title: str | None = None
    note_date: datetime | None = None
    user_context: str | None = None
    labels: list[str] | None = None
    category_ids: list[UUID] | None = None
    output_preferences: OutputPreferences | None = None


class NoteUpdate(BaseModel):
    """Schema for updating a note."""

    title: str | None = None
    processed_content: str | None = None
    note_date: datetime | None = None
    note_type: NoteType | None = None
    tags: list[str] | None = None
    user_context: str | None = None
    labels: list[str] | None = None
    category_ids: list[UUID] | None = None
    output_preferences: OutputPreferences | None = None


class NoteResponse(BaseSchema):
    """Full note response schema."""

    id: UUID
    title: str | None
    raw_content: str | None
    processed_content: str | None
    summary: str | None
    source_type: str
    original_filename: str | None
    note_type: str | None
    key_information: dict | None
    detected_entities: dict | None
    processing_status: str
    processing_error: str | None
    user_context: str | None
    output_preferences: dict | None
    note_metadata: dict
    note_date: datetime | None
    created_at: datetime
    updated_at: datetime

    # Related items
    media: list[NoteMediaResponse] = []
    action_items: list[ActionItemResponse] = []
    categories: list[CategoryRead] = []

    @property
    def labels(self) -> list[str]:
        """Get labels from note_metadata."""
        return self.note_metadata.get("labels", [])


class NoteUploadResponse(BaseModel):
    """Response schema for note uploads including background job info."""
    note_id: UUID
    job_id: str | None = None
    status: str


class NoteListItem(BaseSchema):
    """Condensed note for list views."""

    id: UUID
    title: str | None
    summary: str | None
    source_type: str
    note_type: str | None
    processing_status: str
    action_item_count: int = 0
    note_date: datetime | None
    created_at: datetime
    note_metadata: dict = {}

    @property
    def labels(self) -> list[str]:
        """Get labels from note_metadata."""
        return self.note_metadata.get("labels", [])


# Paginated response type
PaginatedNotesResponse = PaginatedResponse[NoteListItem]


# ================== Analysis Request ==================


class AnalyzeRequest(BaseModel):
    """Request schema for triggering analysis with context."""

    user_context: str | None = None
    output_preferences: OutputPreferences | None = None
    labels: list[str] | None = None


# ================== Filters ==================


class NoteFilters(BaseModel):
    """Filters for listing notes."""

    source_type: SourceType | None = None
    note_type: NoteType | None = None
    processing_status: ProcessingStatus | None = None
    date_from: datetime | None = None
    date_to: datetime | None = None
    search: str | None = None
    labels: list[str] | None = None
    category_ids: list[UUID] | None = None


class NoteProcessingStatus(BaseSchema):
    """Processing status response for a note."""

    id: UUID
    processing_status: str
    processing_error: str | None
    has_content: bool
    has_analysis: bool
    has_embeddings: bool


# ================== Email Draft ==================


from enum import Enum


class EmailStyle(str, Enum):
    """Email style options."""
    FORMAL = "formal"
    PROFESSIONAL = "professional"
    CASUAL = "casual"


class EmailDraftRequest(BaseModel):
    """Request schema for generating an email draft."""

    recipients: list[str] = Field(..., min_length=1, description="List of recipient names")
    style: EmailStyle = Field(default=EmailStyle.PROFESSIONAL, description="Email style")
    greeting_template: str = Field(default="Hi {name},", description="Greeting template with {name} placeholder")
    signature_template: str = Field(default="Best regards,", description="Signature template")
    user_name: str = Field(default="", description="Sender's name for signature")


class EmailDraftResponse(BaseSchema):
    """Response schema for generated email draft."""

    subject: str
    body: str
    recipients: list[str]
