import asyncio
from src.database import async_session_maker
from sqlalchemy import text

async def main():
    try:
        async with async_session_maker() as session:
            print("Checking database...")
            result = await session.execute(text("SELECT 1"))
            print(f"Database response: {result.scalar()}")
    except Exception as e:
        print(f"Database error: {e}")

if __name__ == "__main__":
    asyncio.run(main())
