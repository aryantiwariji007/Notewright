"""Upload handling for notes - images and audio files."""

import json
from datetime import datetime
from uuid import UUID

from fastapi import UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from src.notes.models import Note, NoteMedia, ProcessingStatus, SourceType
from src.notes.repository import NoteRepository
from src.notes.schemas import NoteResponse
from src.processing.storage import get_storage_service
from src.processing.pipeline import ProcessingPipeline
from src.shared.exceptions import BadRequestError


# Allowed MIME types
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
ALLOWED_AUDIO_TYPES = {"audio/mpeg", "audio/wav", "audio/webm", "audio/ogg", "audio/mp4", "audio/x-m4a"}
ALLOWED_PDF_TYPES = {"application/pdf"}
ALLOWED_TYPES = ALLOWED_IMAGE_TYPES | ALLOWED_AUDIO_TYPES | ALLOWED_PDF_TYPES

# Max file sizes (in bytes)
MAX_IMAGE_SIZE = 20 * 1024 * 1024  # 20 MB
MAX_AUDIO_SIZE = 100 * 1024 * 1024  # 100 MB
MAX_PDF_SIZE = 50 * 1024 * 1024  # 50 MB


class UploadService:
    """Service for handling file uploads and creating notes."""

    def __init__(self, session: AsyncSession):
        self.session = session
        self.repository = NoteRepository(session)
        self.storage = get_storage_service()
        self.pipeline = ProcessingPipeline(session)

    def _validate_file(self, file: UploadFile, content_length: int | None = None) -> str:
        """
        Validate uploaded file.

        Returns:
            The detected source type ('image' or 'voice')

        Raises:
            BadRequestError if validation fails
        """
        content_type = file.content_type or "application/octet-stream"

        if content_type not in ALLOWED_TYPES:
            raise BadRequestError(
                f"File type '{content_type}' not supported. "
                f"Allowed: {', '.join(sorted(ALLOWED_TYPES))}"
            )

        # Determine source type
        if content_type in ALLOWED_IMAGE_TYPES:
            source_type = "image"
            max_size = MAX_IMAGE_SIZE
        elif content_type in ALLOWED_PDF_TYPES:
            source_type = "image"  # Treat PDF as visual document
            max_size = MAX_PDF_SIZE
        else:
            source_type = "voice"
            max_size = MAX_AUDIO_SIZE

        # Check file size if provided
        if content_length and content_length > max_size:
            raise BadRequestError(
                f"File too large. Maximum size for {source_type} is {max_size // (1024*1024)} MB"
            )

        return source_type

    async def upload_single(
        self,
        file: UploadFile,
        title: str | None = None,
        note_date: datetime | None = None,
        crop_data: str | None = None,
        process_immediately: bool = True,
    ) -> dict:
        """
        Upload a single file and create a note.

        Args:
            file: The uploaded file
            title: Optional title for the note
            note_date: Optional date for the note
            crop_data: Optional JSON string with crop coordinates
            process_immediately: Whether to process the file immediately

        Returns:
            Dictionary with note_id, job_id, and status
        """
        # Read file content to get size
        content = await file.read()
        await file.seek(0)  # Reset for later read

        # Validate
        source_type = self._validate_file(file, len(content))

        # Parse crop data if provided
        parsed_crop_data = None
        if crop_data and crop_data.strip() and crop_data != "string":
            try:
                parsed_crop_data = json.loads(crop_data)
            except json.JSONDecodeError:
                raise BadRequestError("Invalid crop_data JSON")

        # Save file to storage
        file_info = await self.storage.save_file(
            content=content,
            original_filename=file.filename or "unknown",
            media_type=file.content_type or "application/octet-stream",
        )

        # Create note
        note = Note(
            title=title,
            source_type=source_type,
            original_filename=file.filename,
            processing_status=ProcessingStatus.PENDING.value,
            note_date=note_date or datetime.now(),
        )

        note = await self.repository.create(note)

        # Create media record
        media = NoteMedia(
            note_id=note.id,
            media_type=source_type,
            file_path=file_info["file_path"],
            file_size=file_info["file_size"],
            mime_type=file_info["media_type"],
            crop_data=parsed_crop_data,
        )

        self.session.add(media)
        await self.session.commit()
        await self.session.refresh(note)

        # Enqueue job if requested
        job_id = None
        if process_immediately:
            from src.shared.queue import enqueue_job
            job_id = await enqueue_job("process_note_task", str(note.id))
            if job_id:
                # Update status to processing since job is enqueued
                note.processing_status = ProcessingStatus.PROCESSING.value
                await self.session.commit()

        return {
            "note_id": note.id,
            "job_id": job_id,
            "status": note.processing_status
        }

    async def upload_batch(
        self,
        files: list[UploadFile],
        title_prefix: str | None = None,
        note_date: datetime | None = None,
    ) -> list[dict]:
        """
        Upload multiple files as a batch.

        Args:
            files: List of uploaded files
            title_prefix: Optional prefix for note titles
            note_date: Optional date for all notes

        Returns:
            List of dictionaries with note_id, job_id, and status
        """
        if not files:
            raise BadRequestError("No files provided")

        if len(files) > 20:
            raise BadRequestError("Maximum 20 files per batch upload")

        results = []
        for i, file in enumerate(files, 1):
            title = f"{title_prefix} - Page {i}" if title_prefix else f"Page {i}"
            result = await self.upload_single(
                file=file,
                title=title,
                note_date=note_date,
                process_immediately=True,
            )
            results.append(result)

        return results
