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
    ai_provider: str = "ollama"  # "ollama", "anthropic", or "gemini"
    anthropic_api_key: str = ""
    google_api_key: str = ""
    ollama_base_url: str = "http://host.docker.internal:11434"
    ollama_model: str = "llama3.2"

    # Processing
    whisper_model: str = "base"
    storage_path: str = "./storage"
    ocr_engine: str = "paddle"  # "paddle" or "easyocr"

    # Vision extraction settings
    vision_model: str = "claude-sonnet-4-20250514"  # Best balance of speed/accuracy
    vision_max_tokens: int = 4000  # Enough for long documents
    use_vision_extraction: bool = True  # Feature flag to switch between vision and OCR

    # Application
    debug: bool = False
    api_v1_prefix: str = "/api/v1"

    # Analysis Settings
    analysis_persona: str = "general"  # "general", "software_developer", "sales_person"

    # CORS
    cors_origins: list[str] = ["http://localhost:3000"]


@lru_cache
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()
