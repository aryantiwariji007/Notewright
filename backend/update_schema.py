import asyncio
from sqlalchemy import text
from src.database import engine

async def update_schema():
    async with engine.begin() as conn:
        print("Updating categories table schema...")
        try:
            await conn.execute(text("ALTER TABLE categories ADD COLUMN position INTEGER DEFAULT 0"))
            print("Added column 'position'")
        except Exception as e:
            print(f"Position column might already exist: {e}")
            
        try:
            await conn.execute(text("ALTER TABLE categories ADD COLUMN is_archived BOOLEAN DEFAULT FALSE"))
            print("Added column 'is_archived'")
        except Exception as e:
            print(f"is_archived column might already exist: {e}")
            
    print("Schema update complete.")

if __name__ == "__main__":
    asyncio.run(update_schema())
