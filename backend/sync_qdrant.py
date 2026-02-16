
import asyncio
import sys
import os
from pathlib import Path

# Add backend to python path
sys.path.append(str(Path(__file__).parent))

from sqlalchemy import select
from sqlalchemy.orm import selectinload
from src.database import async_session_maker
from src.notes.models import Note
from src.categories.models import Category
from src.customers.models import Customer
from src.search.vector_store import get_qdrant_service

async def sync_metadata():
    print("Starting Qdrant metadata sync...")
    qdrant = get_qdrant_service()
    
    async with async_session_maker() as session:
        # Fetch all notes with categories loaded
        stmt = select(Note).options(selectinload(Note.categories))
        result = await session.execute(stmt)
        notes = result.scalars().all()
        
        print(f"Found {len(notes)} notes to check.")
        
        count = 0
        for note in notes:
            category_ids = [str(c.id) for c in note.categories]
            tags = []
            if note.note_metadata and "user_tags" in note.note_metadata:
                tags = note.note_metadata["user_tags"] or []
            
            payload = {
                "category_ids": category_ids,
                "tags": tags
            }
            
            try:
                # Update payload in Qdrant
                qdrant.update_note_payload(note.id, payload)
                count += 1
            except Exception as e:
                print(f"Error updating note {note.id}: {e}")
                
        print(f"Successfully synced metadata for {count} notes.")

if __name__ == "__main__":
    if sys.platform == "win32":
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    asyncio.run(sync_metadata())
