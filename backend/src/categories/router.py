from typing import List, Optional, Dict, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.database import get_async_session
from src.categories.models import Category
from src.categories.schemas import CategoryCreate, CategoryRead, CategoryUpdate, CategoryTreeNode
from src.categories.ai_service import CategoryAIService

router = APIRouter(prefix="/categories", tags=["categories"])


@router.get("/smart", response_model=List[Dict[str, Any]])
async def get_smart_categories(
    session: AsyncSession = Depends(get_async_session)
):
    """Get dynamic 'smart' categories."""
    service = CategoryAIService(session)
    return await service.get_smart_categories()


from pydantic import BaseModel


class NoteSuggestRequest(BaseModel):
    content: str
    top_k: int = 3


@router.post("/suggest", response_model=List[Dict[str, Any]])
async def suggest_categories(
    request: NoteSuggestRequest,
    session: AsyncSession = Depends(get_async_session)
):
    """Suggest categories for a new note."""
    service = CategoryAIService(session)
    return await service.suggest_categories(request.content, request.top_k)


@router.get("/search", response_model=List[Dict[str, Any]])
async def semantic_search_categories(
    q: str,
    limit: int = 5,
    session: AsyncSession = Depends(get_async_session)
):
    """Semantic search for categories."""
    service = CategoryAIService(session)
    return await service.semantic_search_categories(q, limit)


@router.post("/{category_id}/summarize")
async def summarize_category(
    category_id: UUID,
    session: AsyncSession = Depends(get_async_session)
):
    """Auto-generate category description based on its notes."""
    service = CategoryAIService(session)
    description = await service.auto_generate_description(category_id)
    
    # Update category
    category = await session.get(Category, category_id)
    if category:
        category.description = description
        await session.commit()
        
    return {"description": description}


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
async def get_category_tree(
    session: AsyncSession = Depends(get_async_session),
    include_archived: bool = False
):
    """Get categories as a hierarchical tree with counts."""
    from sqlalchemy.orm import selectinload, load_only
    from src.notes.models import Note, ActionItem

    # Fetch all categories with their notes and action items (through notes)
    # Optimize to only load necessary fields
    query = select(Category).options(
        selectinload(Category.notes)
        .load_only(
            Note.id, 
            Note.title, 
            Note.summary, 
            Note.source_type, 
            Note.note_type, 
            Note.processing_status, 
            Note.created_at,
            Note.updated_at
        )
        .selectinload(Note.action_items)
        .load_only(
            ActionItem.id,
            ActionItem.note_id,
            ActionItem.content,
            ActionItem.priority,
            ActionItem.status,
            ActionItem.due_date,
            ActionItem.created_at
        )
    )
    
    if not include_archived:
        query = query.where(Category.is_archived == False)
        
    query = query.order_by(Category.position.asc(), Category.name.asc())
    
    result = await session.execute(query)
    all_categories = result.scalars().all()
    
    # Map for easy access
    nodes = {}
    for c in all_categories:
        # Calculate counts
        note_count = len(c.notes)
        action_item_count = sum(len(n.action_items) for n in c.notes)
        
        node_data = CategoryRead.model_validate(c).model_dump()
        node_data["note_count"] = note_count
        node_data["action_item_count"] = action_item_count
        node_data["notes"] = [
            {
                "id": str(n.id),
                "title": n.title,
                "summary": n.summary,
                "source_type": n.source_type,
                "note_type": n.note_type,
                "processing_status": n.processing_status,
                "created_at": n.created_at.isoformat() if n.created_at else None
            } for n in c.notes
        ]
        
        node_data["action_items"] = []
        for n in c.notes:
            for ai in n.action_items:
                node_data["action_items"].append({
                    "id": str(ai.id),
                    "note_id": str(ai.note_id),
                    "content": ai.content,
                    "priority": ai.priority,
                    "status": ai.status,
                    "due_date": ai.due_date.isoformat() if ai.due_date else None,
                    "created_at": ai.created_at.isoformat() if ai.created_at else None
                })
        
        nodes[c.id] = CategoryTreeNode(**node_data, children=[])
        
    root_nodes = []
    
    for category in all_categories:
        node = nodes[category.id]
        if category.parent_id and category.parent_id in nodes:
            parent_node = nodes[category.parent_id]
            parent_node.children.append(node)
        else:
            root_nodes.append(node)
            
    return root_nodes


@router.post("/templates", status_code=status.HTTP_201_CREATED)
async def create_category_templates(
    template_name: str,
    session: AsyncSession = Depends(get_async_session)
):
    """Create a set of categories from a template."""
    templates = {
        "meeting_notes": [
            {"name": "Internal Meetings", "color": "#3b82f6", "icon": "Users"},
            {"name": "Client Meetings", "color": "#10b981", "icon": "Briefcase"},
            {"name": "Board Meetings", "color": "#6366f1", "icon": "Shield"},
        ],
        "sprint_planning": [
            {"name": "Backlog", "color": "#94a3b8", "icon": "List"},
            {"name": "In Progress", "color": "#3b82f6", "icon": "Clock"},
            {"name": "Review", "color": "#f59e0b", "icon": "Eye"},
            {"name": "Done", "color": "#10b981", "icon": "CheckCircle"},
        ],
        "research": [
            {"name": "Market Research", "color": "#8b5cf6", "icon": "TrendingUp"},
            {"name": "Competitor Analysis", "color": "#ec4899", "icon": "Search"},
            {"name": "User Interview", "color": "#f43f5e", "icon": "User"},
        ],
    }

    if template_name not in templates:
        raise HTTPException(status_code=400, detail="Invalid template name")

    new_categories = []
    
    # Create a parent category for the template
    parent_name = template_name.replace("_", " ").title()
    parent_cat = Category(
        name=parent_name,
        color="#5B21B6", # Deep Purple for template groups
        icon="FolderTree"
    )
    session.add(parent_cat)
    await session.flush() # Get ID for children
    
    for i, item in enumerate(templates[template_name]):
        cat = Category(**item, position=i, parent_id=parent_cat.id)
        session.add(cat)
        new_categories.append(cat)

    await session.commit()
    return {"message": f"Created {len(new_categories)} categories under '{parent_name}' template folder"}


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
