
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from src.database import get_async_session
from src.webhooks.schemas import WebhookCreate, WebhookResponse, WebhookUpdate
from src.webhooks.service import WebhookService

from typing import List

router = APIRouter(prefix="/webhooks", tags=["webhooks"])

@router.post("/", response_model=WebhookResponse, status_code=status.HTTP_201_CREATED)
async def create_webhook(
    data: WebhookCreate,
    session: AsyncSession = Depends(get_async_session)
):
    service = WebhookService(session)
    return await service.create(data)

@router.get("/", response_model=List[WebhookResponse])
async def list_webhooks(
    session: AsyncSession = Depends(get_async_session)
):
    service = WebhookService(session)
    return await service.get_all()

@router.get("/{id}", response_model=WebhookResponse)
async def get_webhook(
    id: UUID,
    session: AsyncSession = Depends(get_async_session)
):
    service = WebhookService(session)
    return await service.get(id)

@router.patch("/{id}", response_model=WebhookResponse)
async def update_webhook(
    id: UUID,
    data: WebhookUpdate,
    session: AsyncSession = Depends(get_async_session)
):
    service = WebhookService(session)
    return await service.update(id, data)

@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_webhook(
    id: UUID,
    session: AsyncSession = Depends(get_async_session)
):
    service = WebhookService(session)
    await service.delete(id)
