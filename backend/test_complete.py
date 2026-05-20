import asyncio
import sys
import os
import httpx
from datetime import datetime

# Add current directory to path to ensure we can import app
sys.path.append(os.getcwd())

from app.core.config import settings

async def main():
    print("=" * 60)
    print("AI Summary Pipeline Integration Test")
    print("=" * 60)
    
    # 1. Fetch meetings from the backend to get an ID
    headers = {
        "Authorization": f"Bearer {settings.INTERNAL_BOT_SECRET}"
    }
    
    # Connect directly to Postgres to find/create a meeting to test on
    from app.db.session import AsyncSessionLocal
    from app.models.meeting import Meeting, PlatformType, MeetingStatus
    from app.models.user import User
    from sqlalchemy import select
    
    async with AsyncSessionLocal() as db:
        # Find the admin user
        res = await db.execute(select(User).limit(1))
        user = res.scalar_one_or_none()
        if not user:
            print("[ERROR] No user found. Run create_user.py first.")
            return
            
        # Find or create a test meeting
        res = await db.execute(select(Meeting).order_by(Meeting.created_at.desc()).limit(1))
        meeting = res.scalar_one_or_none()
        
        if not meeting:
            print("[INFO] Creating a new test meeting...")
            meeting = Meeting(
                url="https://meet.google.com/mus-fqzz-ckn",
                platform=PlatformType.GOOGLE_MEET,
                title="Weekly Development Sync Demo",
                scheduled_time=datetime.utcnow(),
                duration_minutes=30,
                purpose="Synchronize frontend layout and backend AI summaries.",
                status=MeetingStatus.SCHEDULED,
                user_id=user.id
            )
            db.add(meeting)
            await db.commit()
            await db.refresh(meeting)
            
        meeting_id = meeting.id
        print(f"[OK] Testing with meeting: {meeting.title} (ID: {meeting_id})")
        
    # 2. Call the `/complete` endpoint
    url = f"http://localhost:8000/api/v1/meetings/{meeting_id}/complete"
    print(f"[INFO] Hitting endpoint: {url}")
    
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(
                url,
                headers=headers,
                timeout=120.0
            )
            print(f"[INFO] Response Status: {response.status_code}")
            if response.status_code == 204:
                print("[SUCCESS] API responded with 204 No Content!")
                print("[INFO] AI background task is now running. Waiting 15 seconds for Gemini...")
                
                # Poll database to check when the summary is ready
                for attempt in range(15):
                    await asyncio.sleep(2)
                    async with AsyncSessionLocal() as db:
                        res = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
                        m = res.scalar_one()
                        if m.summary:
                            print("\n" + "=" * 60)
                            print("[SUCCESS] AI Insights generated successfully!")
                            print("=" * 60)
                            print(f"Summary:\n{m.summary}")
                            print("-" * 60)
                            print(f"Action Items:\n{m.action_items}")
                            print("-" * 60)
                            print(f"Transcript Snippet:\n{m.transcript[:300]}...")
                            print("=" * 60)
                            return
                print("[WARN] Timeout waiting for Gemini summary.")
            else:
                print(f"[ERROR] API failed: {response.text}")
        except Exception as e:
            print(f"[ERROR] Request failed: {e}")

if __name__ == "__main__":
    asyncio.run(main())
