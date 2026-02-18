import asyncio
from src.database import async_session_maker
from sqlalchemy import select, func
from src.notes.models import Note
from src.customers.models import Customer
from src.categories.models import Category

async def main():
    async with async_session_maker() as session:
        result = await session.execute(select(func.count(Note.id)))
        print(f"Notes: {result.scalar()}")

if __name__ == "__main__":
    asyncio.run(main())
