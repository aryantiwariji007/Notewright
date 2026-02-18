from datetime import datetime
from uuid import UUID
from typing import Optional, List
from pydantic import BaseModel, ConfigDict


class CategoryBase(BaseModel):
    name: str
    description: Optional[str] = None
    color: Optional[str] = None
    icon: Optional[str] = None
    parent_id: Optional[UUID] = None
    position: int = 0
    is_archived: bool = False


class CategoryCreate(CategoryBase):
    pass


class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    color: Optional[str] = None
    icon: Optional[str] = None
    parent_id: Optional[UUID] = None
    position: Optional[int] = None
    is_archived: Optional[bool] = None


class CategoryRead(CategoryBase):
    id: UUID
    created_at: datetime
    updated_at: datetime
    note_count: int = 0
    action_item_count: int = 0

    model_config = ConfigDict(from_attributes=True)


class CategoryTreeNode(CategoryRead):
    children: List["CategoryTreeNode"] = []
    notes: List[dict] = []
    action_items: List[dict] = []

    model_config = ConfigDict(from_attributes=True)
