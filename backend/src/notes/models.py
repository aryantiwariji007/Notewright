from datetime import datetime
from enum import Enum
from uuid import UUID

from sqlalchemy import DateTime, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from src.database import Base
from src.shared.models import TimestampMixin, UUIDMixin
from src.shared.associations import customer_notes, note_categories

from typing import TYPE_CHECKING
if TYPE_CHECKING:
    from src.customers.models import Customer
    from src.categories.models import Category


class SourceType(str, Enum):
    """Source type for notes."""

    IMAGE = "image"
    VOICE = "voice"
    TEXT = "text"
    BATCH = "batch"


class NoteType(str, Enum):
    """Classification type for notes."""

    MEETING = "meeting"
    IDEA = "idea"
    FEATURE_REQUEST = "feature_request"
    GENERAL = "general"


class ProcessingStatus(str, Enum):
    """Processing status for notes."""

    PENDING = "pending"
    PROCESSING = "processing"
    AWAITING_CONTEXT = "awaiting_context"  # Captured, waiting for user context
    COMPLETED = "completed"
    FAILED = "failed"


class Note(Base, UUIDMixin, TimestampMixin):
    """Note model representing a single note entry."""

    __tablename__ = "notes"

    # Content
    title: Mapped[str | None] = mapped_column(String(500))
    raw_content: Mapped[str | None] = mapped_column(Text)
    processed_content: Mapped[str | None] = mapped_column(Text)
    summary: Mapped[str | None] = mapped_column(Text)

    # Source information
    source_type: Mapped[str] = mapped_column(String(50), default=SourceType.TEXT.value)
    original_filename: Mapped[str | None] = mapped_column(String(255))

    # AI analysis results
    note_type: Mapped[str | None] = mapped_column(String(50))
    key_information: Mapped[dict | None] = mapped_column(JSONB, default=dict)
    detected_entities: Mapped[dict | None] = mapped_column(JSONB, default=dict)

    # Processing status
    processing_status: Mapped[str] = mapped_column(
        String(50),
        default=ProcessingStatus.PENDING.value,
    )
    processing_error: Mapped[str | None] = mapped_column(Text)

    # User-provided context for analysis
    user_context: Mapped[str | None] = mapped_column(Text)
    output_preferences: Mapped[dict | None] = mapped_column(JSONB, default=dict)

    # Extra metadata (includes labels)
    note_metadata: Mapped[dict] = mapped_column(JSONB, default=dict)
    note_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    # Relationships
    media: Mapped[list["NoteMedia"]] = relationship(
        back_populates="note",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    action_items: Mapped[list["ActionItem"]] = relationship(
        back_populates="note",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    customers: Mapped[list["Customer"]] = relationship(
        secondary="customer_notes",
        back_populates="notes",
        lazy="selectin",
    )
    categories: Mapped[list["Category"]] = relationship(
        secondary=note_categories,
        back_populates="notes",
        lazy="selectin",
    )


class NoteMedia(Base, UUIDMixin):
    """Media files associated with a note."""

    __tablename__ = "note_media"

    note_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("notes.id", ondelete="CASCADE"),
        nullable=False,
    )

    # File info
    media_type: Mapped[str] = mapped_column(String(50))  # image, audio
    file_path: Mapped[str] = mapped_column(String(500))
    file_size: Mapped[int | None] = mapped_column()
    mime_type: Mapped[str | None] = mapped_column(String(100))

    # Image-specific
    width: Mapped[int | None] = mapped_column()
    height: Mapped[int | None] = mapped_column()
    crop_data: Mapped[dict | None] = mapped_column(JSONB)

    # Audio-specific
    duration_seconds: Mapped[int | None] = mapped_column()

    # Processing
    transcription: Mapped[str | None] = mapped_column(Text)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default="now()",
    )

    # Relationships
    note: Mapped["Note"] = relationship(back_populates="media")


class ActionItemStatus(str, Enum):
    """Status for action items."""

    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class ActionItemPriority(str, Enum):
    """Priority levels for action items."""

    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    URGENT = "urgent"


class ActionItem(Base, UUIDMixin, TimestampMixin):
    """Action items extracted from notes."""

    __tablename__ = "action_items"

    note_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("notes.id", ondelete="CASCADE"),
        nullable=False,
    )

    content: Mapped[str] = mapped_column(Text, nullable=False)
    assignee: Mapped[str | None] = mapped_column(String(255))
    due_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    priority: Mapped[str] = mapped_column(
        String(20),
        default=ActionItemPriority.MEDIUM.value,
    )
    status: Mapped[str] = mapped_column(
        String(20),
        default=ActionItemStatus.PENDING.value,
    )

    extracted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default="now()",
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    # Relationships
    note: Mapped["Note"] = relationship(back_populates="action_items")
