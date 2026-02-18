from datetime import datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from src.notes.models import ActionItem, ActionItemStatus, Note, ProcessingStatus, SourceType
from src.categories.models import Category
from sqlalchemy import select
from src.notes.repository import ActionItemRepository, NoteRepository
from src.notes.schemas import (
    ActionItemResponse,
    ActionItemCreate,
    ActionItemUpdate,
    NoteCreate,
    NoteFilters,
    NoteListItem,
    NoteResponse,
    NoteUpdate,
    PaginatedNotesResponse,
    PaginatedActionItemsResponse,
)
from src.shared.exceptions import NotFoundError
from src.shared.schemas import PaginatedResponse
from src.webhooks.service import WebhookService


class NoteService:
    """Service layer for note operations."""

    def __init__(self, session: AsyncSession):
        self.session = session
        self.repository = NoteRepository(session)
        self.action_item_repository = ActionItemRepository(session)

    async def create_from_text(self, data: NoteCreate) -> NoteResponse:
        """Create a note from text input."""
        # Build initial metadata with labels if provided
        note_metadata = {}
        if data.labels:
            note_metadata["labels"] = data.labels

        note = Note(
            title=data.title,
            raw_content=data.content,
            processed_content=data.content,
            source_type=SourceType.TEXT.value,
            # Text notes with context go straight to completed; otherwise await context
            processing_status=(
                ProcessingStatus.COMPLETED.value
                if data.user_context
                else ProcessingStatus.AWAITING_CONTEXT.value
            ),
            note_date=data.note_date or datetime.now(),
            user_context=data.user_context,
            output_preferences=data.output_preferences.model_dump() if data.output_preferences else None,
            note_metadata=note_metadata,
        )

        if data.category_ids:
            result = await self.session.execute(
                select(Category).where(Category.id.in_(data.category_ids))
            )
            note.categories = list(result.scalars().all())

        # Create note first to get ID
        note = await self.repository.create(note)

        # Then re-fetch with eager loading to prevent MissingGreenlet error
        from sqlalchemy.orm import selectinload
        stmt = (
            select(Note)
            .options(
                selectinload(Note.categories),
                selectinload(Note.media),
                selectinload(Note.action_items)
            )
            .where(Note.id == note.id)
        )
        result = await self.session.execute(stmt)
        note = result.scalar_one()
        
        # Trigger webhook
        webhook_service = WebhookService(self.session)
        await webhook_service.trigger("note.created", {
            "id": str(note.id),
            "title": note.title,
            "source_type": note.source_type,
            "created_at": note.created_at
        })
        
        return NoteResponse.model_validate(note)

    async def get_by_id(self, note_id: UUID) -> NoteResponse:
        """Get a note by ID."""
        note = await self.repository.get_by_id(note_id)
        if not note:
            raise NotFoundError("Note", str(note_id))
        return NoteResponse.model_validate(note)

    async def list_notes(
        self,
        page: int = 1,
        page_size: int = 20,
        filters: NoteFilters | None = None,
    ) -> PaginatedNotesResponse:
        """Get paginated list of notes."""
        notes, total = await self.repository.get_list(
            page=page,
            page_size=page_size,
            filters=filters,
        )

        items = [
            NoteListItem(
                id=note.id,
                title=note.title,
                summary=note.summary,
                source_type=note.source_type,
                note_type=note.note_type,
                processing_status=note.processing_status,
                action_item_count=len(note.action_items),
                note_date=note.note_date,
                created_at=note.created_at,
                note_metadata=note.note_metadata or {},
            )
            for note in notes
        ]

        return PaginatedResponse.create(
            items=items,
            total=total,
            page=page,
            page_size=page_size,
        )

    async def update(self, note_id: UUID, data: NoteUpdate) -> NoteResponse:
        """Update a note."""
        note = await self.repository.get_by_id(note_id)
        if not note:
            raise NotFoundError("Note", str(note_id))

        content_changed = False
        metadata_changed = False

        # Update fields
        if data.title is not None:
            note.title = data.title
        if data.processed_content is not None:
            if note.processed_content != data.processed_content:
                content_changed = True
            note.processed_content = data.processed_content
        if data.note_date is not None:
            note.note_date = data.note_date
        if data.note_type is not None:
            note.note_type = data.note_type.value
        if data.tags is not None:
            # Store user tags in note_metadata
            current_metadata = note.note_metadata or {}
            current_metadata["user_tags"] = data.tags
            note.note_metadata = current_metadata
            metadata_changed = True
        if data.labels is not None:
            # Store labels in note_metadata
            current_metadata = note.note_metadata or {}
            current_metadata["labels"] = data.labels
            note.note_metadata = current_metadata
        if data.user_context is not None:
            note.user_context = data.user_context
        if data.output_preferences is not None:
            note.output_preferences = data.output_preferences.model_dump()
        
        if data.category_ids is not None:
            if not data.category_ids:
                note.categories = []
            else:
                result = await self.session.execute(
                    select(Category).where(Category.id.in_(data.category_ids))
                )
                note.categories = list(result.scalars().all())
            metadata_changed = True

        # Capture payload data before DB commit potentially expires relationships
        category_ids_for_payload = [str(c.id) for c in note.categories] if note.categories else []
        tags_for_payload = []
        if note.note_metadata and "user_tags" in note.note_metadata:
            tags_for_payload = note.note_metadata["user_tags"] or []

        note = await self.repository.update(note)

        # Regenerate embeddings if content changed
        if content_changed:
            await self._regenerate_embeddings(note)
        elif metadata_changed:
            try:
                from src.search.vector_store import get_qdrant_service
                qdrant_service = get_qdrant_service()
                
                payload_update = {
                    "category_ids": category_ids_for_payload,
                    "tags": tags_for_payload
                }
                    
                qdrant_service.update_note_payload(note.id, payload_update)
            except Exception as e:
                print(f"Warning: Failed to update metadata for note {note.id}: {e}")

        # Trigger webhook
        webhook_service = WebhookService(self.session)
        await webhook_service.trigger("note.updated", {
            "id": str(note.id),
            "title": note.title,
            "processing_status": note.processing_status
        })

        return NoteResponse.model_validate(note)

    async def _regenerate_embeddings(self, note: Note) -> None:
        """Regenerate embeddings for a note after content update."""
        try:
            from src.processing.embeddings import get_embeddings_service
            from src.search.vector_store import get_qdrant_service

            embeddings_service = get_embeddings_service()
            qdrant_service = get_qdrant_service()

            text = note.processed_content or note.raw_content
            if not text or not text.strip():
                return

            import anyio
            embedding = await anyio.to_thread.run_sync(
                embeddings_service.embed_note, note.title, text
            )

            tags = []
            if note.key_information and isinstance(note.key_information, dict):
                tags = note.key_information.get("tags_suggested", [])

            category_ids = [str(c.id) for c in note.categories] if note.categories else []

            qdrant_service.upsert_note(
                note_id=note.id,
                embedding=embedding,
                title=note.title,
                source_type=note.source_type,
                note_type=note.note_type,
                processing_status=note.processing_status,
                created_at=note.created_at,
                tags=tags,
                category_ids=category_ids,
            )
        except Exception as e:
            # Log but don't fail the update if embedding fails
            print(f"Warning: Failed to regenerate embeddings for note {note.id}: {e}")

    async def delete(self, note_id: UUID) -> None:
        """Delete a note and its associated vector embeddings."""
        note = await self.repository.get_by_id(note_id)
        if not note:
            raise NotFoundError("Note", str(note_id))

        # Delete from Qdrant first (if the note has embeddings)
        try:
            from src.search.vector_store import get_qdrant_service
            qdrant = get_qdrant_service()
            qdrant.delete_note(note_id)
        except Exception:
            # Don't fail the delete if Qdrant cleanup fails
            pass

        await self.repository.delete(note)


class ActionItemService:
    """Service layer for action item operations."""

    def __init__(self, session: AsyncSession):
        self.session = session
        self.repository = ActionItemRepository(session)

    async def create(self, data: ActionItemCreate) -> ActionItemResponse:
        """Create a new action item."""
        action_item = ActionItem(
            note_id=data.note_id,
            content=data.content,
            assignee=data.assignee,
            due_date=data.due_date,
            priority=data.priority.value,
            status=ActionItemStatus.PENDING.value,
        )
        action_item = await self.repository.create(action_item)
        return ActionItemResponse.model_validate(action_item)

    async def delete(self, action_item_id: UUID) -> None:
        """Delete an action item."""
        action_item = await self.repository.get_by_id(action_item_id)
        if not action_item:
            raise NotFoundError("ActionItem", str(action_item_id))
        await self.repository.delete(action_item)

    async def get_by_id(self, action_item_id: UUID) -> ActionItemResponse:
        """Get an action item by ID."""
        action_item = await self.repository.get_by_id(action_item_id)
        if not action_item:
            raise NotFoundError("ActionItem", str(action_item_id))
        return ActionItemResponse.model_validate(action_item)

    async def get_by_note_id(self, note_id: UUID) -> list[ActionItemResponse]:
        """Get all action items for a note."""
        items = await self.repository.get_by_note_id(note_id)
        return [ActionItemResponse.model_validate(item) for item in items]

    async def get_pending(self, limit: int = 50, priority: str | None = None) -> PaginatedActionItemsResponse:
        """Get pending action items with total count."""
        items, total = await self.repository.get_pending(limit, priority)
        
        response_items = [ActionItemResponse.model_validate(item) for item in items]
        
        return PaginatedActionItemsResponse.create(
            items=response_items,
            total=total,
            page=1,
            page_size=limit
        )

    async def update(
        self,
        action_item_id: UUID,
        data: ActionItemUpdate,
    ) -> ActionItemResponse:
        """Update an action item."""
        action_item = await self.repository.get_by_id(action_item_id)
        if not action_item:
            raise NotFoundError("ActionItem", str(action_item_id))

        # Update fields
        if data.content is not None:
            action_item.content = data.content
        if data.assignee is not None:
            action_item.assignee = data.assignee
        if data.due_date is not None:
            action_item.due_date = data.due_date
        if data.priority is not None:
            action_item.priority = data.priority.value
        if data.status is not None:
            action_item.status = data.status.value
            if data.status == ActionItemStatus.COMPLETED:
                action_item.completed_at = datetime.now()

        action_item = await self.repository.update(action_item)
        
        # Trigger webhook
        if data.status: # Only trigger if status changed or similar significant update
             webhook_service = WebhookService(self.session)
             await webhook_service.trigger("action_item.updated", {
                 "id": str(action_item.id),
                 "note_id": str(action_item.note_id),
                 "content": action_item.content,
                 "status": action_item.status,
                 "updated_at": datetime.now() # using now since updated_at might not be on model base
             })

        return ActionItemResponse.model_validate(action_item)
