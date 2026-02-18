"""Chat service for RAG-based conversations."""

from typing import List, Dict, Any
from uuid import UUID

from src.processing.embeddings import get_embeddings_service
from src.search.vector_store import get_qdrant_service
from src.processing.analysis import get_analysis_service
from src.search.chat_schemas import ChatRequest, ChatResponse, ChatSource, ChatMessage
from src.config import get_settings

settings = get_settings()

RAG_PROMPT = """You are NoteWright AI, an assistant that helps users understand and query their notes.
Use the following extracted notes to answer the user's question. 

<notes_context>
{context}
</notes_context>

User Question: {question}

Instructions:
1. Base your answer ONLY on the provided notes.
2. If the answer is not in the notes, say that you don't have that information.
3. Be concise and professional.
4. If there are multiple relevant notes, synthesize the information.

Answer:"""

class ChatService:
    """Service for RAG-based chat using notes context."""

    def __init__(self):
        self._embeddings = get_embeddings_service()
        self._qdrant = get_qdrant_service()
        self._ai = get_analysis_service()

    async def chat(self, request: ChatRequest) -> ChatResponse:
        """Process a chat request using RAG."""
        query = request.message
        
        # 1. Get relevant context
        embedding = self._embeddings.embed_query(query)
        
        # Filter by category if provided
        category_ids = [str(request.category_id)] if request.category_id else None
        
        search_results = self._qdrant.search(
            query_embedding=embedding,
            limit=request.limit,
            category_ids=category_ids,
            score_threshold=0.3
        )

        # 2. Format context for prompt
        context_parts = []
        sources = []
        
        for i, res in enumerate(search_results):
            title = res.payload.get("title", "Untitled")
            content = res.payload.get("content", "") # Ensure content is in payload
            
            context_parts.append(f"Note {i+1} [{title}]:\n{content}")
            
            sources.append(ChatSource(
                id=UUID(res.note_id),
                title=title,
                snippet=content[:200] + "..." if len(content) > 200 else content,
                score=res.score
            ))

        context_str = "\n\n".join(context_parts)
        
        # 3. Generate answer
        if not context_parts:
            return ChatResponse(
                answer="I couldn't find any relevant notes to answer your question.",
                sources=[]
            )

        prompt = RAG_PROMPT.format(
            context=context_str,
            question=query
        )

        if settings.ai_provider == "gemini":
            from google import genai
            client = genai.Client(api_key=settings.google_api_key)
            model_id = "gemini-2.0-flash"
            completion = client.models.generate_content(
                model=model_id,
                contents=prompt
            )
            answer = completion.text
        elif settings.ai_provider == "ollama":
            completion = self._ai.ollama_client.chat(
                model=settings.ollama_model,
                messages=[{"role": "user", "content": prompt}]
            )
            answer = completion['message']['content']
        else:
            # Use a more capable model for RAG if possible, or fall back to a default
            model = getattr(settings, "anthropic_model", "claude-3-5-sonnet-latest")
            completion = self._ai.anthropic_client.messages.create(
                model=model,
                max_tokens=1000,
                messages=[{"role": "user", "content": prompt}]
            )
            answer = completion.content[0].text

        return ChatResponse(
            answer=answer,
            sources=sources
        )

def get_chat_service() -> ChatService:
    """Dependency for ChatService."""
    return ChatService()
