"""Qdrant vector store service for semantic search."""

from dataclasses import dataclass
from datetime import datetime
from typing import List, Dict, Any
from uuid import UUID

from qdrant_client import QdrantClient
from qdrant_client.http import models
from qdrant_client.http.models import (
    Distance,
    FieldCondition,
    Filter,
    MatchValue,
    PointStruct,
    Range,
    VectorParams,
)

from src.config import get_settings

settings = get_settings()

COLLECTION_NAME = "notes"
EMBEDDING_DIMENSION = 768  # hkunlp/instructor-xl (was 384 for all-MiniLM-L6-v2)


@dataclass
class SearchResult:
    """Result from vector search."""

    note_id: str
    score: float
    payload: Dict[str, Any]


class QdrantService:
    """Service for interacting with Qdrant vector database."""

    def __init__(self, url: str | None = None):
        """
        Initialize the Qdrant service.

        Args:
            url: Qdrant server URL. Defaults to settings.qdrant_url.
        """
        self.url = url or settings.qdrant_url
        self._client: QdrantClient | None = None

    @property
    def client(self) -> QdrantClient:
        """Lazy load the Qdrant client and ensure collection exists."""
        if self._client is None:
            self._client = QdrantClient(url=self.url)
            # Only ensure collection exists once on startup/initialization
            self._ensure_collection()
        return self._client

    def _ensure_collection(self) -> None:
        """Create the notes collection if it doesn't exist or has wrong dimension."""
        collections = self._client.get_collections().collections
        collection_names = [c.name for c in collections]

        if COLLECTION_NAME in collection_names:
            # Check if dimension matches
            collection_info = self._client.get_collection(COLLECTION_NAME)
            # Handle both single vector and multiple vectors (if any)
            try:
                current_size = collection_info.config.params.vectors.size
                if current_size != EMBEDDING_DIMENSION:
                    print(f"Dimension mismatch in Qdrant: expected {EMBEDDING_DIMENSION}, got {current_size}. Recreating collection...")
                    self._client.delete_collection(COLLECTION_NAME)
                    collection_names.remove(COLLECTION_NAME)
            except (AttributeError, ValueError):
                # If we can't find the size or something else is wrong, recreate just in case
                pass

        if COLLECTION_NAME not in collection_names:
            self._client.create_collection(
                collection_name=COLLECTION_NAME,
                vectors_config=VectorParams(
                    size=EMBEDDING_DIMENSION,
                    distance=Distance.COSINE,
                ),
            )

            # Create payload indexes for filtering
            self._client.create_payload_index(
                collection_name=COLLECTION_NAME,
                field_name="source_type",
                field_schema=models.PayloadSchemaType.KEYWORD,
            )
            self._client.create_payload_index(
                collection_name=COLLECTION_NAME,
                field_name="note_type",
                field_schema=models.PayloadSchemaType.KEYWORD,
            )
            self._client.create_payload_index(
                collection_name=COLLECTION_NAME,
                field_name="processing_status",
                field_schema=models.PayloadSchemaType.KEYWORD,
            )
            self._client.create_payload_index(
                collection_name=COLLECTION_NAME,
                field_name="created_at",
                field_schema=models.PayloadSchemaType.DATETIME,
            )

    def upsert_note(
        self,
        note_id: UUID,
        embedding: List[float],
        content: str | None = None,
        title: str | None = None,
        source_type: str | None = None,
        note_type: str | None = None,
        processing_status: str | None = None,
        created_at: datetime | None = None,
        customer_ids: List[str] | None = None,
        category_ids: List[str] | None = None,
        tags: List[str] | None = None,
    ) -> None:
        """
        Insert or update a note embedding in Qdrant.

        Args:
            note_id: The note's UUID.
            embedding: The embedding vector.
            content: Note content (sanitized/processed).
            title: Note title for display.
            source_type: Source type (text, image, voice).
            note_type: Note classification.
            processing_status: Processing status.
            created_at: Creation timestamp.
            customer_ids: Associated customer IDs.
            category_ids: Associated category IDs.
            tags: Associated tags.
        """
        payload = {
            "note_id": str(note_id),
            "content": content,
            "title": title,
            "source_type": source_type,
            "note_type": note_type,
            "processing_status": processing_status,
            "customer_ids": customer_ids or [],
            "category_ids": category_ids or [],
            "tags": tags or [],
        }

        if created_at:
            payload["created_at"] = created_at.isoformat()

        point = PointStruct(
            id=str(note_id),
            vector=embedding,
            payload=payload,
        )

        self.client.upsert(
            collection_name=COLLECTION_NAME,
            points=[point],
        )

    def delete_note(self, note_id: UUID) -> None:
        """
        Delete a note embedding from Qdrant.

        Args:
            note_id: The note's UUID.
        """
        self.client.delete(
            collection_name=COLLECTION_NAME,
            points_selector=models.PointIdsList(
                points=[str(note_id)],
            ),
        )

    def update_note_payload(self, note_id: UUID, payload: Dict[str, Any]) -> None:
        """
        Update specific fields in the note payload.

        Args:
            note_id: The note's UUID.
            payload: Dictionary of fields to update.
        """
        self.client.set_payload(
            collection_name=COLLECTION_NAME,
            payload=payload,
            points=[str(note_id)],
        )

    def search(
        self,
        query_embedding: List[float],
        limit: int = 20,
        source_type: str | None = None,
        note_type: str | None = None,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        customer_ids: List[str] | None = None,
        category_ids: List[str] | None = None,
        tags: List[str] | None = None,
        score_threshold: float = 0.3,
    ) -> List[SearchResult]:
        """
        Search for similar notes using vector similarity.

        Args:
            query_embedding: The query embedding vector.
            limit: Maximum number of results.
            source_type: Filter by source type.
            note_type: Filter by note type.
            date_from: Filter notes created after this date.
            date_to: Filter notes created before this date.
            customer_ids: Filter by customer IDs (any match).
            category_ids: Filter by category IDs (any match).
            tags: Filter by tags (any match).
            score_threshold: Minimum similarity score.

        Returns:
            List of SearchResult objects.
        """
        # Build filter conditions
        conditions = []

        if source_type:
            conditions.append(
                FieldCondition(
                    key="source_type",
                    match=MatchValue(value=source_type),
                )
            )

        if note_type:
            conditions.append(
                FieldCondition(
                    key="note_type",
                    match=MatchValue(value=note_type),
                )
            )

        if date_from or date_to:
            range_params = {}
            if date_from:
                range_params["gte"] = date_from.isoformat()
            if date_to:
                range_params["lte"] = date_to.isoformat()
            conditions.append(
                FieldCondition(
                    key="created_at",
                    range=Range(**range_params),
                )
            )

        if customer_ids:
            for cid in customer_ids:
                conditions.append(
                    FieldCondition(
                        key="customer_ids",
                        match=MatchValue(value=cid),
                    )
                )

        if category_ids:
            for cat_id in category_ids:
                conditions.append(
                    FieldCondition(
                        key="category_ids",
                        match=MatchValue(value=cat_id),
                    )
                )

        if tags:
            for tag in tags:
                conditions.append(
                    FieldCondition(
                        key="tags",
                        match=MatchValue(value=tag),
                    )
                )

        # Create filter if we have conditions
        query_filter = Filter(must=conditions) if conditions else None

        # Execute search using query_points (newer API)
        results = self.client.query_points(
            collection_name=COLLECTION_NAME,
            query=query_embedding,
            query_filter=query_filter,
            limit=limit,
            score_threshold=score_threshold,
        )

        return [
            SearchResult(
                note_id=str(hit.id),
                score=hit.score,
                payload=hit.payload or {},
            )
            for hit in results.points
        ]

    def get_collection_info(self) -> Dict[str, Any]:
        """Get information about the notes collection."""
        info = self.client.get_collection(COLLECTION_NAME)
        return {
            "vectors_count": info.vectors_count,
            "points_count": info.points_count,
            "status": info.status.value,
        }


# Singleton instance
_qdrant_service: QdrantService | None = None


def get_qdrant_service() -> QdrantService:
    """Get or create the Qdrant service singleton."""
    global _qdrant_service
    if _qdrant_service is None:
        _qdrant_service = QdrantService()
    return _qdrant_service
