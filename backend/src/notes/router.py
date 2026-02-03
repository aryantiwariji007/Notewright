from datetime import datetime
from pathlib import Path
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession

from src.database import get_async_session
from src.notes.models import NoteType, ProcessingStatus, SourceType
from src.notes.schemas import (
    ActionItemResponse,
    ActionItemUpdate,
    AnalyzeRequest,
    EmailDraftRequest,
    EmailDraftResponse,
    NoteCreate,
    NoteFilters,
    NoteListItem,
    NoteProcessingStatus,
    NoteResponse,
    NoteUpdate,
    PaginatedNotesResponse,
)
from src.notes.service import ActionItemService, NoteService
from src.notes.upload import UploadService

router = APIRouter(prefix="/notes", tags=["notes"])


def get_note_service(
    session: AsyncSession = Depends(get_async_session),
) -> NoteService:
    """Dependency to get note service."""
    return NoteService(session)


def get_action_item_service(
    session: AsyncSession = Depends(get_async_session),
) -> ActionItemService:
    """Dependency to get action item service."""
    return ActionItemService(session)


def get_upload_service(
    session: AsyncSession = Depends(get_async_session),
) -> UploadService:
    """Dependency to get upload service."""
    return UploadService(session)


# ================== Notes Endpoints ==================


@router.get("", response_model=PaginatedNotesResponse)
async def list_notes(
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
    source_type: SourceType | None = Query(None, description="Filter by source type"),
    note_type: NoteType | None = Query(None, description="Filter by note type"),
    processing_status: ProcessingStatus | None = Query(
        None, description="Filter by processing status"
    ),
    date_from: datetime | None = Query(None, description="Filter notes from date"),
    date_to: datetime | None = Query(None, description="Filter notes to date"),
    search: str | None = Query(None, description="Search in title and content"),
    labels: list[str] | None = Query(None, description="Filter by labels"),
    service: NoteService = Depends(get_note_service),
) -> PaginatedNotesResponse:
    """List notes with pagination and filters."""
    filters = NoteFilters(
        source_type=source_type,
        note_type=note_type,
        processing_status=processing_status,
        date_from=date_from,
        date_to=date_to,
        search=search,
        labels=labels,
    )
    return await service.list_notes(page=page, page_size=page_size, filters=filters)


@router.post("", response_model=NoteResponse, status_code=status.HTTP_201_CREATED)
async def create_note(
    data: NoteCreate,
    service: NoteService = Depends(get_note_service),
) -> NoteResponse:
    """Create a new note from text input."""
    return await service.create_from_text(data)


@router.post("/upload", response_model=NoteResponse, status_code=status.HTTP_201_CREATED)
async def upload_note(
    file: UploadFile = File(..., description="Image or audio file to upload"),
    title: str | None = Form(None, description="Optional title for the note"),
    note_date: datetime | None = Form(None, description="Optional date for the note"),
    crop_data: str | None = Form(None, description="Optional JSON crop coordinates"),
    service: UploadService = Depends(get_upload_service),
) -> NoteResponse:
    """
    Upload an image or audio file to create a note.

    Supported formats:
    - Images: JPEG, PNG, WebP, GIF (max 20MB)
    - Audio: MP3, WAV, WebM, OGG, M4A (max 100MB)

    The file will be processed (OCR for images, transcription for audio)
    and the extracted text will be stored in the note.
    """
    return await service.upload_single(
        file=file,
        title=title,
        note_date=note_date,
        crop_data=crop_data,
    )


@router.post("/upload/batch", response_model=list[NoteResponse], status_code=status.HTTP_201_CREATED)
async def upload_batch(
    files: list[UploadFile] = File(..., description="Multiple files to upload"),
    title_prefix: str | None = Form(None, description="Prefix for note titles"),
    note_date: datetime | None = Form(None, description="Date for all notes"),
    service: UploadService = Depends(get_upload_service),
) -> list[NoteResponse]:
    """
    Upload multiple files as a batch.

    Each file will be processed and create a separate note.
    Maximum 20 files per batch.
    """
    return await service.upload_batch(
        files=files,
        title_prefix=title_prefix,
        note_date=note_date,
    )


@router.post("/{note_id}/reprocess", response_model=NoteResponse)
async def reprocess_note(
    note_id: UUID,
    session: AsyncSession = Depends(get_async_session),
) -> NoteResponse:
    """Reprocess a note (re-run OCR/transcription)."""
    from src.processing.pipeline import ProcessingPipeline
    from src.notes.repository import NoteRepository

    repo = NoteRepository(session)
    note = await repo.get_by_id(note_id)

    if not note:
        from src.shared.exceptions import NotFoundError
        raise NotFoundError("Note", str(note_id))

    if not note.media:
        from src.shared.exceptions import BadRequestError
        raise BadRequestError("Note has no media to reprocess")

    pipeline = ProcessingPipeline(session)
    await pipeline.process_note(note_id)

    note = await repo.get_by_id(note_id)
    return NoteResponse.model_validate(note)


@router.post("/{note_id}/analyze", response_model=NoteResponse)
async def analyze_note(
    note_id: UUID,
    request: AnalyzeRequest | None = None,
    session: AsyncSession = Depends(get_async_session),
) -> NoteResponse:
    """
    Run AI analysis on a note with optional user context.

    The user can provide:
    - user_context: What this note is about (e.g., "Meeting with accountant about Q4 taxes")
    - output_preferences: What to extract (action_items, reminders, key_information)
    - labels: User-defined labels for the note

    Analysis will use the provided context to better understand and extract relevant info.
    Existing action items will be replaced with newly extracted ones.
    """
    from src.processing.pipeline import ProcessingPipeline
    from src.notes.repository import NoteRepository
    from src.shared.exceptions import NotFoundError, BadRequestError

    repo = NoteRepository(session)
    note = await repo.get_by_id(note_id)

    if not note:
        raise NotFoundError("Note", str(note_id))

    if not note.processed_content and not note.raw_content:
        raise BadRequestError("Note has no content to analyze")

    # Use capture_only=False since we're explicitly running analysis now
    pipeline = ProcessingPipeline(session, capture_only=False)

    # Extract context from request if provided
    user_context = request.user_context if request else None
    output_preferences = request.output_preferences.model_dump() if request and request.output_preferences else None
    labels = request.labels if request else None

    result = await pipeline.analyze_note(
        note_id,
        user_context=user_context,
        output_preferences=output_preferences,
        labels=labels,
    )

    if not result.success:
        raise BadRequestError(result.error or "Analysis failed")

    note = await repo.get_by_id(note_id)
    return NoteResponse.model_validate(note)


@router.post("/{note_id}/draft-email", response_model=EmailDraftResponse)
async def generate_email_draft(
    note_id: UUID,
    request: EmailDraftRequest,
    session: AsyncSession = Depends(get_async_session),
) -> EmailDraftResponse:
    """
    Generate an email draft from the note's summary and action items.

    The email draft will be styled based on the request parameters and include:
    - A generated subject line
    - Content based on the note summary
    - Action items if present
    - User-specified greeting and signature
    """
    from src.notes.repository import NoteRepository
    from src.processing.email_draft import (
        EmailDraftRequest as ServiceRequest,
        EmailStyle,
        get_email_draft_service,
    )
    from src.shared.exceptions import NotFoundError, BadRequestError

    repo = NoteRepository(session)
    note = await repo.get_by_id(note_id)

    if not note:
        raise NotFoundError("Note", str(note_id))

    if not note.summary and not note.processed_content and not note.raw_content:
        raise BadRequestError("Note has no content to generate email from")

    # Extract action items content
    action_items = [item.content for item in note.action_items] if note.action_items else None

    # Extract key points from key_information
    key_points = None
    if note.key_information and isinstance(note.key_information, dict):
        key_points = note.key_information.get("points", [])

    # Use summary or fall back to processed/raw content
    note_summary = note.summary or note.processed_content or note.raw_content or ""

    # Convert schema enum to service enum
    style_map = {
        "formal": EmailStyle.FORMAL,
        "professional": EmailStyle.PROFESSIONAL,
        "casual": EmailStyle.CASUAL,
    }

    service = get_email_draft_service()
    service_request = ServiceRequest(
        recipients=request.recipients,
        style=style_map.get(request.style.value, EmailStyle.PROFESSIONAL),
        greeting_template=request.greeting_template,
        signature_template=request.signature_template,
        user_name=request.user_name,
        note_summary=note_summary,
        action_items=action_items,
        key_points=key_points,
    )

    result = service.generate_draft(service_request)

    return EmailDraftResponse(
        subject=result.subject,
        body=result.body,
        recipients=result.recipients,
    )


@router.get("/{note_id}/status", response_model=NoteProcessingStatus)
async def get_note_status(
    note_id: UUID,
    session: AsyncSession = Depends(get_async_session),
) -> NoteProcessingStatus:
    """
    Get processing status for a note.

    Returns the current processing state including:
    - processing_status: pending, processing, completed, failed
    - processing_error: Error message if failed
    - has_content: Whether extracted/processed content exists
    - has_analysis: Whether AI analysis has been performed
    - has_embeddings: Whether vector embeddings exist in Qdrant
    """
    from src.notes.repository import NoteRepository
    from src.shared.exceptions import NotFoundError

    repo = NoteRepository(session)
    note = await repo.get_by_id(note_id)

    if not note:
        raise NotFoundError("Note", str(note_id))

    # Check if embeddings exist in Qdrant
    has_embeddings = False
    try:
        from src.search.vector_store import get_qdrant_service
        qdrant = get_qdrant_service()
        results = qdrant.client.retrieve(
            collection_name="notes",
            ids=[str(note_id)],
        )
        has_embeddings = len(results) > 0
    except Exception:
        pass

    return NoteProcessingStatus(
        id=note.id,
        processing_status=note.processing_status,
        processing_error=note.processing_error,
        has_content=bool(note.processed_content or note.raw_content),
        has_analysis=note.summary is not None,
        has_embeddings=has_embeddings,
    )


@router.get("/{note_id}", response_model=NoteResponse)
async def get_note(
    note_id: UUID,
    service: NoteService = Depends(get_note_service),
) -> NoteResponse:
    """Get a note by ID."""
    return await service.get_by_id(note_id)


@router.get("/{note_id}/media/{media_id}")
async def get_note_media(
    note_id: UUID,
    media_id: UUID,
    session: AsyncSession = Depends(get_async_session),
) -> FileResponse:
    """
    Get a media file for a note.

    Returns the original uploaded media file (image or audio).
    """
    from src.notes.repository import NoteRepository
    from src.processing.storage import get_storage_service
    from src.shared.exceptions import NotFoundError

    repo = NoteRepository(session)
    note = await repo.get_by_id(note_id)

    if not note:
        raise NotFoundError("Note", str(note_id))

    # Find the media item
    media = next((m for m in note.media if m.id == media_id), None)
    if not media:
        raise NotFoundError("Media", str(media_id))

    storage = get_storage_service()
    full_path = storage.get_full_path(media.file_path)

    if not full_path.exists():
        raise NotFoundError("Media file", str(media_id))

    return FileResponse(
        path=str(full_path),
        media_type=media.mime_type or "application/octet-stream",
        filename=note.original_filename or full_path.name,
    )


@router.patch("/{note_id}", response_model=NoteResponse)
async def update_note(
    note_id: UUID,
    data: NoteUpdate,
    service: NoteService = Depends(get_note_service),
) -> NoteResponse:
    """Update a note."""
    return await service.update(note_id, data)


@router.delete("/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_note(
    note_id: UUID,
    service: NoteService = Depends(get_note_service),
) -> None:
    """Delete a note."""
    await service.delete(note_id)


# ================== Action Items Endpoints ==================


@router.get("/{note_id}/action-items", response_model=list[ActionItemResponse])
async def get_note_action_items(
    note_id: UUID,
    service: ActionItemService = Depends(get_action_item_service),
) -> list[ActionItemResponse]:
    """Get action items for a note."""
    return await service.get_by_note_id(note_id)


# Separate router for action items at /api/v1/action-items
action_items_router = APIRouter(prefix="/action-items", tags=["action-items"])


@action_items_router.get("/pending", response_model=list[ActionItemResponse])
async def get_pending_action_items(
    limit: int = Query(50, ge=1, le=100, description="Maximum items to return"),
    service: ActionItemService = Depends(get_action_item_service),
) -> list[ActionItemResponse]:
    """Get pending action items."""
    return await service.get_pending(limit)


@action_items_router.get("/{action_item_id}", response_model=ActionItemResponse)
async def get_action_item(
    action_item_id: UUID,
    service: ActionItemService = Depends(get_action_item_service),
) -> ActionItemResponse:
    """Get an action item by ID."""
    return await service.get_by_id(action_item_id)


@action_items_router.patch("/{action_item_id}", response_model=ActionItemResponse)
async def update_action_item(
    action_item_id: UUID,
    data: ActionItemUpdate,
    service: ActionItemService = Depends(get_action_item_service),
) -> ActionItemResponse:
    """Update an action item."""
    return await service.update(action_item_id, data)
