
from sqlalchemy import String, Boolean, Text
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from src.database import Base
from src.shared.models import TimestampMixin, UUIDMixin


class Webhook(Base, UUIDMixin, TimestampMixin):
    """Webhook model for external notifications."""

    __tablename__ = "webhooks"

    url: Mapped[str] = mapped_column(String(500), nullable=False)
    description: Mapped[str | None] = mapped_column(String(500))
    events: Mapped[list[str]] = mapped_column(ARRAY(String), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    secret: Mapped[str | None] = mapped_column(String(255))  # For HMAC signature
    headers: Mapped[dict | None] = mapped_column(JSONB, default=dict)
