from typing import List, Dict, Any
from uuid import UUID
import numpy as np
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from src.categories.models import Category
from src.notes.models import Note
from src.processing.embeddings import get_embeddings_service
from src.processing.analysis import get_analysis_service
from src.search.vector_store import get_qdrant_service

class CategoryAIService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.embeddings = get_embeddings_service()
        self.analysis = get_analysis_service()
        self.qdrant = get_qdrant_service()

    async def suggest_categories(self, note_content: str, top_k: int = 3) -> List[Dict[str, Any]]:
        """Suggest categories for a note based on semantic similarity."""
        from sqlalchemy.orm import selectinload
        import anyio
        
        # 1. Embed note content (Sync call to SentenceTransformer)
        note_embedding = await anyio.to_thread.run_sync(
            self.embeddings.embed_query, note_content
        )
        note_embedding_arr = np.array(note_embedding)
        note_norm = np.linalg.norm(note_embedding_arr)
        
        if note_norm == 0:
            return []

        # 2. Get all categories with notes pre-loaded
        stmt = select(Category).options(selectinload(Category.notes))
        result = await self.session.execute(stmt)
        categories = result.scalars().all()
        
        # 3. Collect ALL note IDs for bulk retrieval to minimize network calls
        all_note_ids = set()
        for cat in categories:
            for n in cat.notes:
                all_note_ids.add(str(n.id))
        
        # 4. Bulk fetch ALL vectors from Qdrant in one go
        vector_map = {}
        if all_note_ids:
            try:
                # Sync network call
                points = await anyio.to_thread.run_sync(
                    lambda: self.qdrant.client.retrieve(
                        collection_name="notes",
                        ids=list(all_note_ids),
                        with_vectors=True
                    )
                )
                for p in points:
                    if p.vector:
                        vector_map[str(p.id)] = p.vector
            except Exception as e:
                print(f"Bulk vector retrieval error: {e}")

        # 5. Process each category
        suggestions = []
        for cat in categories:
            cat_notes = cat.notes
            
            # Find which notes for this category have vectors
            cat_vectors = []
            for n in cat_notes:
                v = vector_map.get(str(n.id))
                if v is not None:
                    cat_vectors.append(v)
            
            if not cat_vectors:
                # Fallback to category metadata embedding
                cat_text = f"{cat.name} {cat.description or ''}"
                cat_embedding = await anyio.to_thread.run_sync(
                    self.embeddings.embed_text, cat_text
                )
                cat_embedding_arr = np.array(cat_embedding)
            else:
                # Calculate centroid from pre-fetched vectors
                cat_embedding_arr = np.mean(cat_vectors, axis=0)

            # Cosine similarity safely
            cat_norm = np.linalg.norm(cat_embedding_arr)
            if cat_norm == 0:
                similarity = 0
            else:
                # Ensure same shape for dot product
                if note_embedding_arr.shape == cat_embedding_arr.shape:
                    similarity = np.dot(note_embedding_arr, cat_embedding_arr) / (note_norm * cat_norm)
                else:
                    similarity = 0
            
            suggestions.append({
                "id": str(cat.id),
                "name": cat.name,
                "score": float(similarity)
            })
            
        # Sort and return top K
        suggestions.sort(key=lambda x: x["score"], reverse=True)
        return suggestions[:top_k]

    async def auto_generate_description(self, category_id: UUID) -> str:
        """Generate a description for an existing category based on its notes."""
        from sqlalchemy.orm import selectinload
        
        # Explicitly load notes relationship
        stmt = (
            select(Category)
            .where(Category.id == category_id)
            .options(selectinload(Category.notes))
        )
        result = await self.session.execute(stmt)
        category = result.scalar_one_or_none()
        
        if not category or not category.notes:
            return "A collection of notes and insights."
            
        # Collect note summaries/titles
        context = []
        for n in category.notes[:15]: 
            context.append(f"- {n.title or 'Untitled'}: {n.summary or 'No summary'}")
            
        nl = "\n"
        prompt = f"""
        You are a knowledge organizer. Based on the following notes in the collection '{category.name}', 
        generate a concise, professional description (15-20 words) of what this collection is about.
        
        Notes:
        {nl.join(context)}
        
        Description:
        """
        
        try:
            # Direct call to model for simple completion
            from google import genai
            from src.config import get_settings
            settings = get_settings()
            
            if not settings.google_api_key:
                return "Collection of research and reference notes."
                
            import anyio
            client = genai.Client(api_key=settings.google_api_key)
            model_id = "gemini-2.0-flash"
            
            response = await anyio.to_thread.run_sync(
                lambda: client.models.generate_content(
                    model=model_id,
                    contents=prompt
                )
            )
            return response.text.strip()
        except Exception as e:
            print(f"Summarization error: {e}")
            return f"A collection focused on {category.name} and related topics."

    async def get_smart_categories(self) -> List[Dict[str, Any]]:
        """Return 'virtual' categories based on metadata."""
        from src.notes.models import ActionItem, Note
        from sqlalchemy import func
        
        smart_cats = []
        
        # 1. Frequently Accessed (placeholder - needs access logs)
        # smart_cats.append({{"id": "smart_freq", "name": "Frequently Accessed", "note_count": 0, "icon": "Zap"}})
        
        # 2. Total Pending Action Items
        ai_count_query = select(func.count()).where(ActionItem.status == "pending").select_from(ActionItem)
        ai_count_result = await self.session.execute(ai_count_query)
        ai_count = ai_count_result.scalar() or 0
        
        if ai_count > 0:
            smart_cats.append({
                "id": "smart_action_items",
                "name": "Action Items",
                "note_count": ai_count,
                "icon": "CheckSquare",
                "color": "#ef4444"
            })
            
        return smart_cats

    async def semantic_search_categories(self, query: str, limit: int = 5) -> List[Dict[str, Any]]:
        """
        Search for categories using natural language (Hybrid: Semantic + Full-text).
        Includes 'Note-to-Category' mapping (finding folders with relevant notes).
        """
        from src.search.service import SearchService
        from sqlalchemy import or_, func, text
        from sqlalchemy.orm import selectinload
        
        # 1. Semantic Score (Centroid based / Category notes aggregate)
        semantic_suggestions = await self.suggest_categories(query, top_k=limit * 3)
        semantic_map = {s['id']: s['score'] for s in semantic_suggestions}
        
        # 2. Hybrid Note Search ("Which folders have notes matching this search?")
        search_service = SearchService(self.session)
        note_results = await search_service.combined_search(query=query, limit=30)
        
        note_hit_map = {} 
        if note_results.results:
            note_ids = [UUID(r.id) for r in note_results.results]
            # Fetch these notes with their categories
            n_stmt = select(Note).where(Note.id.in_(note_ids)).options(selectinload(Note.categories))
            notes_with_cats = await self.session.execute(n_stmt)
            
            for note in notes_with_cats.scalars():
                # Get the relevance score of this note from search results
                note_score = next((r.score for r in note_results.results if r.id == str(note.id)), 0)
                for cat in note.categories:
                    cid = str(cat.id)
                    # Accumulate note relevance scores into their parent categories
                    note_hit_map[cid] = note_hit_map.get(cid, 0) + note_score

        # 3. Direct Category Metadata Full-text Search
        ts_query = func.websearch_to_tsquery("english", query)
        ts_vector = func.to_tsvector("english", func.coalesce(Category.name, "") + " " + func.coalesce(Category.description, ""))
        
        ft_stmt = (
            select(Category, func.ts_rank(ts_vector, ts_query).label("rank"))
            .where(
                or_(
                    func.to_tsvector("english", func.coalesce(Category.name, "")).op("@@")(ts_query),
                    Category.name.ilike(f"%{query}%")
                )
            )
            .order_by(text("rank DESC"))
            .limit(limit * 2)
        )
        
        ft_result = await self.session.execute(ft_stmt)
        ft_rows = ft_result.all()
        ft_scores = {}
        for cat, rank in ft_rows:
            # Normalize PostgreSQL rank (typically small 0.0-0.5) to a bounded score
            s = float(rank) if rank else 0.0
            ft_scores[str(cat.id)] = min(0.99, s / (s + 0.05)) if s > 0 else 0.4

        # 4. Integrate all signals
        all_ids = set(semantic_map.keys()) | set(note_hit_map.keys()) | set(ft_scores.keys())
        
        # Prepare info map (names) for the combined results
        info_map = {}
        missing_info_ids = all_ids - set(s['id'] for s in semantic_suggestions)
        if missing_info_ids:
            i_stmt = select(Category).where(Category.id.in_([UUID(cid) for cid in missing_info_ids]))
            i_result = await self.session.execute(i_stmt)
            for c in i_result.scalars():
                info_map[str(c.id)] = c.name
        
        for s in semantic_suggestions:
            info_map[s['id']] = s['name']

        final_results = []
        for cid in all_ids:
            # Get internal signals
            s_score = semantic_map.get(cid, 0.0)
            n_raw = note_hit_map.get(cid, 0.0)
            # Normalize accumulated note scores (e.g., 2 strong hits approx 100% influence)
            n_score = min(1.0, n_raw / 1.5) 
            f_score = ft_scores.get(cid, 0.0)
            
            # Weighted Strategy:
            # 40% - Centroid Similarity (notes aggregate semantic meaning)
            # 40% - Search Hits (folders containing highly relevant specific notes)
            # 20% - Metadata (direct folder name/description keyword match)
            total_score = (s_score * 0.4) + (n_score * 0.4) + (f_score * 0.2)
            
            if cid in info_map:
                final_results.append({
                    "id": cid,
                    "name": info_map[cid],
                    "score": float(total_score)
                })

        # Sort by unified relevance
        final_results.sort(key=lambda x: x["score"], reverse=True)
        return final_results[:limit]
