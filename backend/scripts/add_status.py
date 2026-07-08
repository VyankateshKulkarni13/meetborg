import asyncio
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy import text
from app.core.config import settings
import os

async def main():
    engine = create_async_engine(settings.DATABASE_URL)
    async with engine.begin() as conn:
        print("Adding ProcessingStatus enum...")
        try:
            await conn.execute(text("CREATE TYPE processingstatus AS ENUM ('pending', 'recording', 'uploading', 'processing_gemini', 'completed', 'failed');"))
            print("Enum created.")
        except Exception as e:
            print(f"Enum already exists or error: {e}")
            
        print("Adding processing_status column...")
        try:
            await conn.execute(text("ALTER TABLE meetings ADD COLUMN processing_status processingstatus DEFAULT 'pending';"))
            print("Column processing_status added.")
        except Exception as e:
            print(f"Column processing_status error: {e}")
            
        print("Adding processed_at column...")
        try:
            await conn.execute(text("ALTER TABLE meetings ADD COLUMN processed_at TIMESTAMP WITHOUT TIME ZONE;"))
            print("Column processed_at added.")
        except Exception as e:
            print(f"Column processed_at error: {e}")

if __name__ == "__main__":
    asyncio.run(main())
