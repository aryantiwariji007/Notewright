from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.database import get_async_session
from src.categories.models import Category
from src.categories.schemas import CategoryCreate, CategoryRead, CategoryUpdate, CategoryTreeNode

router = APIRouter(prefix="/categories", tags=["categories"])


@router.get("", response_model=List[CategoryRead])
async def list_categories(
    session: AsyncSession = Depends(get_async_session),
    parent_id: Optional[UUID] = None
):
    """List all categories, optionally filtered by parent_id."""
    query = select(Category)
    if parent_id:
        query = query.where(Category.parent_id == parent_id)
    else:
        # If no parent_id provided, we might want to list only roots or all
        # For now, list all
        pass
    
    result = await session.execute(query)
    return result.scalars().all()


@router.get("/tree", response_model=List[CategoryTreeNode])
async def get_category_tree(session: AsyncSession = Depends(get_async_session)):
    """Get categories as a hierarchical tree."""
    result = await session.execute(select(Category))
    all_categories = result.scalars().all()
    
    # Map for easy access - use CategoryRead first to avoid lazy loading relationships
    nodes = {
        c.id: CategoryTreeNode(**CategoryRead.model_validate(c).model_dump(), children=[])
        for c in all_categories
    }
    root_nodes = []
    
    for category in all_categories:
        node = nodes[category.id]
        if category.parent_id and category.parent_id in nodes:
            parent_node = nodes[category.parent_id]
            parent_node.children.append(node)
        else:
            root_nodes.append(node)
            
    return root_nodes


@router.post("", response_model=CategoryRead, status_code=status.HTTP_201_CREATED)
async def create_category(
    category_in: CategoryCreate,
    session: AsyncSession = Depends(get_async_session)
):
    """Create a new category."""
    category = Category(**category_in.model_dump())
    session.add(category)
    await session.commit()
    await session.refresh(category)
    return category


@router.get("/{category_id}", response_model=CategoryRead)
async def get_category(
    category_id: UUID,
    session: AsyncSession = Depends(get_async_session)
):
    """Get a category by ID."""
    category = await session.get(Category, category_id)
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    return category


@router.put("/{category_id}", response_model=CategoryRead)
async def update_category(
    category_id: UUID,
    category_in: CategoryUpdate,
    session: AsyncSession = Depends(get_async_session)
):
    """Update a category."""
    category = await session.get(Category, category_id)
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    
    update_data = category_in.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(category, key, value)
    
    await session.commit()
    await session.refresh(category)
    return category


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_category(
    category_id: UUID,
    session: AsyncSession = Depends(get_async_session)
):
    """Delete a category."""
    category = await session.get(Category, category_id)
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    
    await session.delete(category)
    await session.commit()
    return None
