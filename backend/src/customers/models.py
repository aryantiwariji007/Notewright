from datetime import datetime
from uuid import UUID
from sqlalchemy import DateTime, ForeignKey, String, Text, Table, Column
from sqlalchemy.orm import Mapped, mapped_column, relationship

from src.database import Base
from src.shared.models import TimestampMixin, UUIDMixin
from src.shared.associations import customer_notes

from typing import TYPE_CHECKING
if TYPE_CHECKING:
    from src.notes.models import Note

# Association table moved to src.shared.associations

class Company(Base, UUIDMixin, TimestampMixin):
    """Company/Organization profile."""
    __tablename__ = "companies"

    name: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    industry: Mapped[str | None] = mapped_column(String(100))
    website: Mapped[str | None] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text)
    location: Mapped[str | None] = mapped_column(String(255))

    # Relationships
    customers: Mapped[list["Customer"]] = relationship(back_populates="company")

class Customer(Base, UUIDMixin, TimestampMixin):
    """Customer/Contact profile."""
    __tablename__ = "customers"

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    email: Mapped[str | None] = mapped_column(String(255), unique=True)
    phone: Mapped[str | None] = mapped_column(String(50))
    job_title: Mapped[str | None] = mapped_column(String(100))
    linkedin_url: Mapped[str | None] = mapped_column(String(255))
    location: Mapped[str | None] = mapped_column(String(255))
    
    company_id: Mapped[UUID | None] = mapped_column(ForeignKey("companies.id", ondelete="SET NULL"))
    
    # Relationships
    company: Mapped["Company | None"] = relationship(back_populates="customers", lazy="selectin")
    notes: Mapped[list["Note"]] = relationship(
        secondary=customer_notes,
        back_populates="customers",
        lazy="selectin"
    )
