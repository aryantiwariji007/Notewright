"""Search API router."""

from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from src.database import get_async_session
from src.search.schemas import (
    CombinedSearchRequest,
    FullTextSearchRequest,
    SearchResponse,
    SemanticSearchRequest,
)
from src.search.service import SearchService

router = APIRouter(prefix="/search", tags=["search"])


def get_search_service(
    session: AsyncSession = Depends(get_async_session),
) -> SearchService:
    """Dependency to get search service."""
    return SearchService(session)


@router.post("/semantic", response_model=SearchResponse)
async def semantic_search(
    request: SemanticSearchRequest,
    service: SearchService = Depends(get_search_service),
) -> SearchResponse:
    """
    Perform semantic search using vector similarity.

    This searches for notes with similar meaning to the query,
    even if they don't contain the exact words.
    """
    return await service.semantic_search(
        query=request.query,
        limit=request.limit,
        source_type=request.source_type,
        note_type=request.note_type,
        date_from=request.date_from,
        date_to=request.date_to,
        tags=request.tags,
        score_threshold=request.score_threshold,
    )


@router.get("/fulltext", response_model=SearchResponse)
async def fulltext_search(
    query: str = Query(..., min_length=1, description="Search query"),
    limit: int = Query(20, ge=1, le=100, description="Maximum results"),
    source_type: Optional[str] = Query(None, description="Filter by source type"),
    note_type: Optional[str] = Query(None, description="Filter by note type"),
    date_from: Optional[datetime] = Query(None, description="Filter from date"),
    date_to: Optional[datetime] = Query(None, description="Filter to date"),
    service: SearchService = Depends(get_search_service),
) -> SearchResponse:
    """
    Perform full-text search using PostgreSQL.

    This searches for exact or partial word matches in note titles and content.
    """
    return await service.fulltext_search(
        query=query,
        limit=limit,
        source_type=source_type,
        note_type=note_type,
        date_from=date_from,
        date_to=date_to,
    )


@router.post("/combined", response_model=SearchResponse)
async def combined_search(
    request: CombinedSearchRequest,
    service: SearchService = Depends(get_search_service),
) -> SearchResponse:
    """
    Perform combined semantic and full-text search.

    This merges results from both search types, weighted by the semantic_weight parameter.
    Default is 70% semantic, 30% full-text.
    """
    return await service.combined_search(
        query=request.query,
        limit=request.limit,
        source_type=request.source_type,
        note_type=request.note_type,
        date_from=request.date_from,
        date_to=request.date_to,
        tags=request.tags,
        semantic_weight=request.semantic_weight,
    )


@router.get("", response_model=SearchResponse)
async def search(
    q: str = Query(..., min_length=1, description="Search query"),
    limit: int = Query(20, ge=1, le=100, description="Maximum results"),
    source_type: Optional[str] = Query(None, description="Filter by source type"),
    note_type: Optional[str] = Query(None, description="Filter by note type"),
    date_from: Optional[datetime] = Query(None, description="Filter from date"),
    date_to: Optional[datetime] = Query(None, description="Filter to date"),
    tags: Optional[List[str]] = Query(None, description="Filter by tags"),
    semantic_weight: float = Query(0.7, ge=0.0, le=1.0, description="Weight for semantic results"),
    service: SearchService = Depends(get_search_service),
) -> SearchResponse:
    """
    Unified search endpoint.
    
    Performs combined semantic and full-text search with filtering.
    """
    return await service.combined_search(
        query=q,
        limit=limit,
        source_type=source_type,
        note_type=note_type,
        date_from=date_from,
        date_to=date_to,
        tags=tags,
        semantic_weight=semantic_weight,
    )


@router.get("/quick", response_model=SearchResponse)
async def quick_search(
    q: str = Query(..., min_length=1, description="Search query"),
    limit: int = Query(10, ge=1, le=50, description="Maximum results"),
    service: SearchService = Depends(get_search_service),
) -> SearchResponse:
    """
    Quick combined search with sensible defaults.

    Convenience endpoint for simple searches without complex filters.
    """
    return await service.combined_search(
        query=q,
        limit=limit,
    )
