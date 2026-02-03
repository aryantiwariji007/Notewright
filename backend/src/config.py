from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    # Database
    database_url: str = "postgresql+asyncpg://notewright:notewright_dev@localhost:5432/notewright"

    # Redis
    redis_url: str = "redis://localhost:6379"

    # Qdrant
    qdrant_url: str = "http://localhost:6333"

    # AI Services
    anthropic_api_key: str = ""

    # Processing
    whisper_model: str = "base"
    storage_path: str = "./storage"

    # Vision extraction settings
    vision_model: str = "claude-sonnet-4-20250514"  # Best balance of speed/accuracy
    vision_max_tokens: int = 4000  # Enough for long documents
    use_vision_extraction: bool = True  # Feature flag to switch between vision and OCR

    # Application
    debug: bool = False
    api_v1_prefix: str = "/api/v1"

    # CORS
    cors_origins: list[str] = ["http://localhost:3000"]


@lru_cache
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()
