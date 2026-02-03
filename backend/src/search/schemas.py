"""Schemas for search functionality."""

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class SemanticSearchRequest(BaseModel):
    """Request for semantic search."""

    query: str = Field(..., min_length=1, description="Search query text")
    limit: int = Field(20, ge=1, le=100, description="Maximum results")
    source_type: Optional[str] = Field(None, description="Filter by source type")
    note_type: Optional[str] = Field(None, description="Filter by note type")
    date_from: Optional[datetime] = Field(None, description="Filter from date")
    date_to: Optional[datetime] = Field(None, description="Filter to date")
    tags: Optional[List[str]] = Field(None, description="Filter by tags")
    score_threshold: float = Field(0.3, ge=0, le=1, description="Minimum similarity score")


class FullTextSearchRequest(BaseModel):
    """Request for full-text search."""

    query: str = Field(..., min_length=1, description="Search query text")
    limit: int = Field(20, ge=1, le=100, description="Maximum results")
    source_type: Optional[str] = Field(None, description="Filter by source type")
    note_type: Optional[str] = Field(None, description="Filter by note type")
    date_from: Optional[datetime] = Field(None, description="Filter from date")
    date_to: Optional[datetime] = Field(None, description="Filter to date")


class CombinedSearchRequest(BaseModel):
    """Request for combined semantic + full-text search."""

    query: str = Field(..., min_length=1, description="Search query text")
    limit: int = Field(20, ge=1, le=100, description="Maximum results")
    source_type: Optional[str] = Field(None, description="Filter by source type")
    note_type: Optional[str] = Field(None, description="Filter by note type")
    date_from: Optional[datetime] = Field(None, description="Filter from date")
    date_to: Optional[datetime] = Field(None, description="Filter to date")
    tags: Optional[List[str]] = Field(None, description="Filter by tags")
    semantic_weight: float = Field(
        0.7, ge=0, le=1, description="Weight for semantic results (1-weight for full-text)"
    )


class SearchResultItem(BaseModel):
    """Individual search result."""

    id: str = Field(..., description="Note ID")
    title: Optional[str] = Field(None, description="Note title")
    source_type: Optional[str] = Field(None, description="Source type")
    note_type: Optional[str] = Field(None, description="Note type")
    created_at: Optional[datetime] = Field(None, description="Creation date")
    score: float = Field(..., description="Relevance score")
    snippet: Optional[str] = Field(None, description="Content snippet")
    match_type: str = Field(..., description="Match type: semantic, fulltext, or combined")


class SearchResponse(BaseModel):
    """Response for search requests."""

    results: List[SearchResultItem]
    total: int = Field(..., description="Total number of results")
    query: str = Field(..., description="Original query")
