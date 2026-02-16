from datetime import datetime
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from src.notes.models import ActionItem, Note, NoteMedia, ProcessingStatus
from src.notes.schemas import NoteFilters


class NoteRepository:
    """Repository for Note database operations."""

    def __init__(self, session: AsyncSession):
        self.session = session

    async def create(self, note: Note) -> Note:
        """Create a new note."""
        self.session.add(note)
        await self.session.commit()
        await self.session.refresh(note)
        return note

    async def get_by_id(self, note_id: UUID) -> Note | None:
        """Get a note by ID with related items."""
        query = (
            select(Note)
            .options(
                selectinload(Note.media),
                selectinload(Note.action_items),
                selectinload(Note.categories),
            )
            .where(Note.id == note_id)
        )
        result = await self.session.execute(query)
        return result.scalar_one_or_none()

    async def get_list(
        self,
        page: int = 1,
        page_size: int = 20,
        filters: NoteFilters | None = None,
    ) -> tuple[list[Note], int]:
        """Get paginated list of notes with filters."""
        query = select(Note).options(
            selectinload(Note.action_items),
            selectinload(Note.categories),
        )

        # Apply filters
        if filters:
            if filters.source_type:
                query = query.where(Note.source_type == filters.source_type.value)
            if filters.note_type:
                query = query.where(Note.note_type == filters.note_type.value)
            if filters.processing_status:
                query = query.where(
                    Note.processing_status == filters.processing_status.value
                )
            if filters.date_from:
                query = query.where(Note.note_date >= filters.date_from)
            if filters.date_to:
                query = query.where(Note.note_date <= filters.date_to)
            if filters.search:
                search_term = f"%{filters.search}%"
                query = query.where(
                    (Note.title.ilike(search_term))
                    | (Note.processed_content.ilike(search_term))
                    | (Note.summary.ilike(search_term))
                )
            if filters.labels:
                # Filter notes that have any of the specified labels
                # Uses PostgreSQL JSONB contains operator
                from sqlalchemy import or_
                label_conditions = [
                    Note.note_metadata["labels"].contains([label])
                    for label in filters.labels
                ]
                query = query.where(or_(*label_conditions))
            
            if filters.category_ids:
                from src.categories.models import Category
                query = query.join(Note.categories).where(Category.id.in_(filters.category_ids))

        # Get total count
        count_query = select(func.count()).select_from(query.subquery())
        count_result = await self.session.execute(count_query)
        total = count_result.scalar() or 0

        # Apply pagination and ordering
        query = (
            query.order_by(Note.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )

        result = await self.session.execute(query)
        notes = list(result.scalars().all())

        return notes, total

    async def update(self, note: Note) -> Note:
        """Update an existing note."""
        await self.session.commit()
        await self.session.refresh(note)
        return note

    async def delete(self, note: Note) -> None:
        """Delete a note."""
        await self.session.delete(note)
        await self.session.commit()

    async def update_processing_status(
        self,
        note_id: UUID,
        status: ProcessingStatus,
        error: str | None = None,
    ) -> None:
        """Update note processing status."""
        note = await self.get_by_id(note_id)
        if note:
            note.processing_status = status.value
            note.processing_error = error
            await self.session.commit()


class ActionItemRepository:
    """Repository for ActionItem database operations."""

    def __init__(self, session: AsyncSession):
        self.session = session

    async def create(self, action_item: ActionItem) -> ActionItem:
        """Create a new action item."""
        self.session.add(action_item)
        await self.session.commit()
        await self.session.refresh(action_item)
        return action_item

    async def get_by_id(self, action_item_id: UUID) -> ActionItem | None:
        """Get an action item by ID."""
        query = select(ActionItem).where(ActionItem.id == action_item_id)
        result = await self.session.execute(query)
        return result.scalar_one_or_none()

    async def get_by_note_id(self, note_id: UUID) -> list[ActionItem]:
        """Get all action items for a note."""
        query = (
            select(ActionItem)
            .where(ActionItem.note_id == note_id)
            .order_by(ActionItem.created_at)
        )
        result = await self.session.execute(query)
        return list(result.scalars().all())

    async def get_pending(self, limit: int = 50, priority: str | None = None) -> tuple[list[ActionItem], int]:
        """Get pending action items with total count."""
        # Query for items
        query = (
            select(ActionItem)
            .where(ActionItem.status == "pending")
        )
        
        if priority:
            query = query.where(ActionItem.priority == priority)
            
        query = (
            query.order_by(ActionItem.due_date.nulls_last(), ActionItem.created_at)
            .limit(limit)
        )
        
        # Query for total count
        count_query = select(func.count()).where(ActionItem.status == "pending").select_from(ActionItem)
        if priority:
            count_query = count_query.where(ActionItem.priority == priority)
        
        result = await self.session.execute(query)
        items = list(result.scalars().all())
        
        count_result = await self.session.execute(count_query)
        total = count_result.scalar() or 0
        
        return items, total

    async def update(self, action_item: ActionItem) -> ActionItem:
        """Update an action item."""
        await self.session.commit()
        await self.session.refresh(action_item)
        return action_item
