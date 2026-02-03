"""File storage service for handling uploaded media files."""

import os
import uuid
import aiofiles
from datetime import datetime
from pathlib import Path

from src.config import get_settings

settings = get_settings()


class StorageService:
    """Service for storing and retrieving uploaded files."""

    def __init__(self, base_path: str | None = None):
        self.base_path = Path(base_path or settings.storage_path)
        self._ensure_directories()

    def _ensure_directories(self) -> None:
        """Ensure storage directories exist."""
        for subdir in ["images", "audio", "temp"]:
            (self.base_path / subdir).mkdir(parents=True, exist_ok=True)

    def _generate_filename(self, original_filename: str, prefix: str = "") -> str:
        """Generate a unique filename preserving the extension."""
        ext = Path(original_filename).suffix.lower()
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        unique_id = uuid.uuid4().hex[:8]
        return f"{prefix}{timestamp}_{unique_id}{ext}"

    def _get_subdir(self, media_type: str) -> str:
        """Get subdirectory based on media type."""
        if media_type in ["image/jpeg", "image/png", "image/webp", "image/gif"]:
            return "images"
        elif media_type in ["audio/mpeg", "audio/wav", "audio/webm", "audio/ogg", "audio/mp4"]:
            return "audio"
        return "temp"

    async def save_file(
        self,
        content: bytes,
        original_filename: str,
        media_type: str,
    ) -> dict:
        """
        Save a file to storage.

        Returns:
            dict with file_path, file_size, and media_type
        """
        subdir = self._get_subdir(media_type)
        filename = self._generate_filename(original_filename)
        relative_path = f"{subdir}/{filename}"
        full_path = self.base_path / relative_path

        async with aiofiles.open(full_path, "wb") as f:
            await f.write(content)

        return {
            "file_path": relative_path,
            "full_path": str(full_path),
            "file_size": len(content),
            "media_type": media_type,
            "original_filename": original_filename,
        }

    async def save_upload(self, upload_file) -> dict:
        """
        Save an uploaded file (FastAPI UploadFile).

        Args:
            upload_file: FastAPI UploadFile object

        Returns:
            dict with file info
        """
        content = await upload_file.read()
        return await self.save_file(
            content=content,
            original_filename=upload_file.filename or "unknown",
            media_type=upload_file.content_type or "application/octet-stream",
        )

    def get_full_path(self, relative_path: str) -> Path:
        """Get the full filesystem path for a relative path."""
        return self.base_path / relative_path

    async def delete_file(self, relative_path: str) -> bool:
        """Delete a file from storage."""
        full_path = self.get_full_path(relative_path)
        if full_path.exists():
            full_path.unlink()
            return True
        return False

    async def file_exists(self, relative_path: str) -> bool:
        """Check if a file exists."""
        return self.get_full_path(relative_path).exists()


# Singleton instance
_storage_service: StorageService | None = None


def get_storage_service() -> StorageService:
    """Get or create storage service instance."""
    global _storage_service
    if _storage_service is None:
        _storage_service = StorageService()
    return _storage_service
