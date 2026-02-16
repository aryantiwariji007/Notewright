import asyncio
from src.database import init_db, engine
from src.settings.models import UserSetting  # Ensure it's imported for metadata
from src.notes.models import Note, ActionItem, NoteMedia
from src.customers.models import Customer, Company
from src.categories.models import Category
from src.webhooks.models import Webhook

async def main():
    print("Initializing database...")
    await init_db()
    print("Done!")

if __name__ == "__main__":
    asyncio.run(main())
