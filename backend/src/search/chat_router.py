"""Chat API router."""

from fastapi import APIRouter, Depends
from src.search.chat_schemas import ChatRequest, ChatResponse
from src.search.chat_service import ChatService, get_chat_service

router = APIRouter(prefix="/chat", tags=["chat"])

@router.post("", response_model=ChatResponse)
async def chat(
    request: ChatRequest,
    service: ChatService = Depends(get_chat_service),
) -> ChatResponse:
    """
    Chat with your notes using RAG.
    
    The AI will search for relevant notes and answer your question based on them.
    """
    return await service.chat(request)
