
import asyncio
import hmac
import hashlib
import json
import httpx
from datetime import datetime
from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession

from src.webhooks.models import Webhook
from src.webhooks.repository import WebhookRepository
from src.webhooks.schemas import WebhookCreate, WebhookUpdate, WebhookResponse
from src.shared.exceptions import NotFoundError

from typing import List

class WebhookService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.repository = WebhookRepository(session)

    async def create(self, data: WebhookCreate) -> WebhookResponse:
        webhook = Webhook(
            url=str(data.url),
            events=data.events,
            description=data.description,
            is_active=data.is_active,
            secret=data.secret,
            headers=data.headers
        )
        created = await self.repository.create(webhook)
        return WebhookResponse.model_validate(created)

    async def get(self, id: UUID) -> WebhookResponse:
        webhook = await self.repository.get_by_id(id)
        if not webhook:
            raise NotFoundError("Webhook", str(id))
        return WebhookResponse.model_validate(webhook)

    async def get_all(self) -> List[WebhookResponse]:
        webhooks = await self.repository.get_all()
        return [WebhookResponse.model_validate(w) for w in webhooks]

    async def update(self, id: UUID, data: WebhookUpdate) -> WebhookResponse:
        webhook = await self.repository.get_by_id(id)
        if not webhook:
            raise NotFoundError("Webhook", str(id))

        if data.url is not None:
            webhook.url = str(data.url)
        if data.events is not None:
            webhook.events = data.events
        if data.description is not None:
            webhook.description = data.description
        if data.is_active is not None:
            webhook.is_active = data.is_active
        if data.secret is not None:
            webhook.secret = data.secret
        if data.headers is not None:
            webhook.headers = data.headers

        updated = await self.repository.update(webhook)
        return WebhookResponse.model_validate(updated)

    async def delete(self, id: UUID) -> None:
        webhook = await self.repository.get_by_id(id)
        if not webhook:
            raise NotFoundError("Webhook", str(id))
        await self.repository.delete(webhook)

    async def trigger(self, event: str, payload: dict) -> None:
        """
        Trigger active webhooks for a given event.
        Fetches webhooks synchronously to ensure DB session is active,
        then dispatches HTTP requests in background.
        """
        # Fetch active webhooks for this event
        webhooks = await self.repository.get_active_by_event(event)

        if not webhooks:
            return

        # Prepare payload wrapper
        full_payload = {
            "event": event,
            "timestamp": datetime.utcnow().isoformat(),
            "data": payload
        }

        # Extract data needed for background task to avoid DB session dependency
        webhook_data = [
            {"url": w.url, "secret": w.secret, "headers": w.headers, "id": str(w.id)}
            for w in webhooks
        ]

        # Dispatch background task
        asyncio.create_task(self._dispatch_webhooks(webhook_data, full_payload))

    async def _dispatch_webhooks(self, webhook_data: list[dict], payload: dict) -> None:
        """Background task to send webhooks."""
        tasks = []
        async with httpx.AsyncClient(timeout=10.0) as client:
            for data in webhook_data:
                tasks.append(self._send_webhook(client, data, payload))
            await asyncio.gather(*tasks, return_exceptions=True)

    async def _send_webhook(self, client: httpx.AsyncClient, webhook_info: dict, payload: dict) -> None:
        """
        Send the webhook request.
        """
        url = webhook_info["url"]
        secret = webhook_info.get("secret")
        headers = webhook_info.get("headers") or {}
        uid = webhook_info["id"]

        # Content type
        headers["Content-Type"] = "application/json"
        headers["User-Agent"] = "NoteWright-Webhook/1.0"

        # Prepare body
        body_bytes = json.dumps(payload, default=str).encode('utf-8')

        # Sign if secret exists
        if secret:
            signature = hmac.new(
                key=secret.encode('utf-8'),
                msg=body_bytes,
                digestmod=hashlib.sha256
            ).hexdigest()
            headers["X-NoteWright-Signature"] = signature

        try:
            response = await client.post(url, content=body_bytes, headers=headers)
            response.raise_for_status()
        except Exception as e:
            print(f"Webhook {uid} failed to send to {url}: {e}")
