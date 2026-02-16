from datetime import datetime
from uuid import UUID
from typing import Optional, List, TYPE_CHECKING

from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from src.database import Base
from src.shared.models import TimestampMixin, UUIDMixin
from src.shared.associations import note_categories

if TYPE_CHECKING:
    from src.notes.models import Note


class Category(Base, UUIDMixin, TimestampMixin):
    """Category model for organizing notes."""

    __tablename__ = "categories"

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text)
    color: Mapped[Optional[str]] = mapped_column(String(50)) # Hex or tailwind color
    icon: Mapped[Optional[str]] = mapped_column(String(50)) # Lucide icon name
    position: Mapped[int] = mapped_column(default=0)
    is_archived: Mapped[bool] = mapped_column(default=False)

    # Hierarchical structure
    parent_id: Mapped[Optional[UUID]] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("categories.id", ondelete="SET NULL"),
        nullable=True,
    )

    # Relationships
    parent: Mapped[Optional["Category"]] = relationship(
        "Category",
        remote_side="Category.id",
        back_populates="children"
    )
    children: Mapped[List["Category"]] = relationship(
        "Category",
        back_populates="parent",
        cascade="all, delete-orphan"
    )
    notes: Mapped[List["Note"]] = relationship(
        secondary=note_categories,
        back_populates="categories"
    )
