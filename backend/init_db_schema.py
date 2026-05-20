import asyncio
import sys
import os

# Add current directory to path to ensure we can import app
sys.path.append(os.getcwd())

from app.db.session import engine
from app.db.base import Base
from sqlalchemy import text

# Import all models to ensure they are registered on Base
from app.models import User, Platform, Meeting, Project, PhaseUpdate, MeetingProjectLink, TeamsMeetingSession

async def upgrade_db():
    print("Connecting to database...")
    async with engine.begin() as conn:
        # Create any tables that don't exist (like teams_meeting_sessions)
        print("Creating any missing tables...")
        await conn.run_sync(Base.metadata.create_all)
        
        # Check and add columns to meetings table
        print("Upgrading meetings table columns...")
        columns_to_add = [
            ("recording_path", "VARCHAR"),
            ("audio_path", "VARCHAR"),
            ("transcript", "TEXT"),
            ("summary", "TEXT"),
            ("action_items", "TEXT")
        ]
        
        for col_name, col_type in columns_to_add:
            try:
                # Use PostgreSQL ADD COLUMN IF NOT EXISTS syntax
                alter_query = f"ALTER TABLE meetings ADD COLUMN IF NOT EXISTS {col_name} {col_type}"
                await conn.execute(text(alter_query))
                print(f"Column '{col_name}' ({col_type}) verified/added.")
            except Exception as e:
                print(f"Could not add column '{col_name}': {e}")
                
    print("Database upgrade completed successfully.")

if __name__ == "__main__":
    asyncio.run(upgrade_db())
