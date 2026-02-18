"""Search service combining semantic and full-text search."""

from datetime import datetime
from typing import List, Dict, Optional
from uuid import UUID

from sqlalchemy import or_, and_, func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from src.notes.models import Note
from src.processing.embeddings import get_embeddings_service
from src.search.vector_store import get_qdrant_service, SearchResult
from src.search.schemas import SearchResultItem, SearchResponse


class SearchService:
    """Service for searching notes using semantic and full-text search."""

    def __init__(self, session: AsyncSession):
        self.session = session
        self._embeddings_service = None
        self._qdrant_service = None

        try:
            self._embeddings_service = get_embeddings_service()
            self._qdrant_service = get_qdrant_service()
        except Exception:
            pass

    async def semantic_search(
        self,
        query: str,
        limit: int = 20,
        source_type: str | None = None,
        note_type: str | None = None,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        tags: List[str] | None = None,
        score_threshold: float = 0.3,
    ) -> SearchResponse:
        """
        Perform semantic search using vector similarity.

        Args:
            query: Search query text.
            limit: Maximum results.
            source_type: Filter by source type.
            note_type: Filter by note type.
            date_from: Filter from date.
            date_to: Filter to date.
            tags: Filter by tags.
            score_threshold: Minimum similarity score.

        Returns:
            SearchResponse with results.
        """
        if not self._embeddings_service or not self._qdrant_service:
            return SearchResponse(results=[], total=0, query=query)

        # Generate query embedding in a background thread
        import anyio
        query_embedding = await anyio.to_thread.run_sync(
            self._embeddings_service.embed_query, query
        )

        # Search in Qdrant
        results = self._qdrant_service.search(
            query_embedding=query_embedding,
            limit=limit,
            source_type=source_type,
            note_type=note_type,
            date_from=date_from,
            date_to=date_to,
            tags=tags,
            score_threshold=score_threshold,
        )

        # Fetch note details from database
        note_ids = [UUID(r.note_id) for r in results]
        notes_map = await self._fetch_notes_map(note_ids)

        # Build response
        items = []
        for result in results:
            note = notes_map.get(result.note_id)
            snippet = None
            if note:
                content = note.processed_content or note.raw_content or ""
                snippet = content[:200] + "..." if len(content) > 200 else content

            items.append(
                SearchResultItem(
                    id=result.note_id,
                    title=result.payload.get("title") or (note.title if note else None),
                    source_type=result.payload.get("source_type"),
                    note_type=result.payload.get("note_type"),
                    created_at=note.created_at if note else None,
                    score=result.score,
                    snippet=snippet,
                    match_type="semantic",
                )
            )

        return SearchResponse(
            results=items,
            total=len(items),
            query=query,
        )

    async def fulltext_search(
        self,
        query: str,
        limit: int = 20,
        source_type: str | None = None,
        note_type: str | None = None,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
    ) -> SearchResponse:
        """
        Perform full-text search using PostgreSQL.

        Args:
            query: Search query text.
            limit: Maximum results.
            source_type: Filter by source type.
            note_type: Filter by note type.
            date_from: Filter from date.
            date_to: Filter to date.

        Returns:
            SearchResponse with results.
        """
        # Build base query with full-text search
        # Using PostgreSQL's to_tsvector and websearch_to_tsquery for better user experience
        ts_query = func.websearch_to_tsquery("english", query)
        ts_vector = func.to_tsvector("english", func.coalesce(Note.title, "") + " " + func.coalesce(Note.processed_content, ""))
        
        search_query = select(
            Note,
            func.ts_rank(ts_vector, ts_query).label("rank"),
        ).where(
            or_(
                func.to_tsvector("english", func.coalesce(Note.title, "")).op("@@")(ts_query),
                func.to_tsvector("english", func.coalesce(Note.processed_content, "")).op("@@")(ts_query),
                Note.title.ilike(f"%{query}%"),
                Note.processed_content.ilike(f"%{query}%"),
            )
        )

        # Apply filters
        if source_type:
            search_query = search_query.where(Note.source_type == source_type)
        if note_type:
            search_query = search_query.where(Note.note_type == note_type)
        if date_from:
            search_query = search_query.where(Note.created_at >= date_from)
        if date_to:
            search_query = search_query.where(Note.created_at <= date_to)

        # Order by rank and limit
        search_query = search_query.order_by(text("rank DESC")).limit(limit)

        result = await self.session.execute(search_query)
        rows = result.all()

        items = []
        for note, rank in rows:
            content = note.processed_content or note.raw_content or ""
            snippet = content[:200] + "..." if len(content) > 200 else content

            # Normalize rank to 0-1 scale
            # ts_rank is not bounded, but for typical notes it's small.
            # If it's 0 (matched via ILike only), give a baseline of 0.4
            score = float(rank) if rank else 0.0
            if score == 0:
                score = 0.4
            else:
                # Boost the score so it looks like a "percentage"
                # A good match might have rank 0.1, we want it to show maybe 80%
                # Use a simple curve: score = rank / (rank + 0.05)
                score = score / (score + 0.05)
            
            normalized_score = min(0.99, max(0.1, score))

            items.append(
                SearchResultItem(
                    id=str(note.id),
                    title=note.title,
                    source_type=note.source_type,
                    note_type=note.note_type,
                    created_at=note.created_at,
                    score=normalized_score,
                    snippet=snippet,
                    match_type="fulltext",
                )
            )

        return SearchResponse(
            results=items,
            total=len(items),
            query=query,
        )

    async def combined_search(
        self,
        query: str,
        limit: int = 20,
        source_type: str | None = None,
        note_type: str | None = None,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        tags: List[str] | None = None,
        semantic_weight: float = 0.7,
    ) -> SearchResponse:
        """
        Perform combined semantic and full-text search.

        Args:
            query: Search query text.
            limit: Maximum results.
            source_type: Filter by source type.
            note_type: Filter by note type.
            date_from: Filter from date.
            date_to: Filter to date.
            tags: Filter by tags.
            semantic_weight: Weight for semantic results (0-1).

        Returns:
            SearchResponse with merged results.
        """
        # Run both searches
        semantic_results = await self.semantic_search(
            query=query,
            limit=limit * 2,  # Get more to allow for merging
            source_type=source_type,
            note_type=note_type,
            date_from=date_from,
            date_to=date_to,
            tags=tags,
        )

        fulltext_results = await self.fulltext_search(
            query=query,
            limit=limit * 2,
            source_type=source_type,
            note_type=note_type,
            date_from=date_from,
            date_to=date_to,
        )

        # Merge results using weighted scoring
        fulltext_weight = 1.0 - semantic_weight
        scores: Dict[str, Dict] = {}

        for item in semantic_results.results:
            if item.id not in scores:
                scores[item.id] = {
                    "item": item,
                    "semantic_score": item.score,
                    "fulltext_score": 0.0,
                }
            else:
                scores[item.id]["semantic_score"] = item.score

        for item in fulltext_results.results:
            if item.id not in scores:
                scores[item.id] = {
                    "item": item,
                    "semantic_score": 0.0,
                    "fulltext_score": item.score,
                }
            else:
                scores[item.id]["fulltext_score"] = item.score
                # Update item if fulltext has better info
                if not scores[item.id]["item"].snippet and item.snippet:
                    scores[item.id]["item"].snippet = item.snippet

        # Calculate combined scores
        combined_items = []
        for note_id, data in scores.items():
            combined_score = (
                data["semantic_score"] * semantic_weight
                + data["fulltext_score"] * fulltext_weight
            )
            item = data["item"]
            item.score = combined_score
            item.match_type = "combined"
            combined_items.append(item)

        # Sort by combined score and limit
        combined_items.sort(key=lambda x: x.score, reverse=True)
        combined_items = combined_items[:limit]

        return SearchResponse(
            results=combined_items,
            total=len(combined_items),
            query=query,
        )

    async def _fetch_notes_map(self, note_ids: List[UUID]) -> Dict[str, Note]:
        """Fetch notes by IDs and return as a map."""
        if not note_ids:
            return {}

        query = select(Note).where(Note.id.in_(note_ids))
        result = await self.session.execute(query)
        notes = result.scalars().all()

        return {str(note.id): note for note in notes}
