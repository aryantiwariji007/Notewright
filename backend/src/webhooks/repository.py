
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from uuid import UUID

from src.webhooks.models import Webhook

from typing import List

class WebhookRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create(self, webhook: Webhook) -> Webhook:
        self.session.add(webhook)
        await self.session.commit()
        await self.session.refresh(webhook)
        return webhook

    async def get_by_id(self, id: UUID) -> Webhook | None:
        result = await self.session.execute(select(Webhook).where(Webhook.id == id))
        return result.scalar_one_or_none()

    async def get_all(self) -> List[Webhook]:
        result = await self.session.execute(select(Webhook))
        return list(result.scalars().all())

    async def update(self, webhook: Webhook) -> Webhook:
        await self.session.commit()
        await self.session.refresh(webhook)
        return webhook

    async def delete(self, webhook: Webhook) -> None:
        await self.session.delete(webhook)
        await self.session.commit()

    async def get_active_by_event(self, event_name: str) -> List[Webhook]:
        # Using overlap operator && for arrays in postgres, or checking contains
        # Since 'events' is ARRAY(String), we check if the array contains the event_name
        stmt = select(Webhook).where(
            Webhook.is_active == True,
            Webhook.events.contains([event_name])
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())
