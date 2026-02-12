from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column

from src.database import Base
from src.shared.models import TimestampMixin, UUIDMixin

class UserSetting(Base, UUIDMixin, TimestampMixin):
    """Global user settings."""

    __tablename__ = "user_settings"

    key: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    value: Mapped[str | None] = mapped_column(Text)
    description: Mapped[str | None] = mapped_column(Text)
