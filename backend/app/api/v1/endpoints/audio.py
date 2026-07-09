from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Depends, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pathlib import Path
import shutil
import uuid
import asyncio
from datetime import datetime
import logging

from app.models.user import User
from app.models.meeting import Meeting, PlatformType, MeetingStatus, ProcessingStatus
from app.core.security import get_current_active_user
from app.db.session import get_db, AsyncSessionLocal
from app.services.gemini_processor import process_meeting

router = APIRouter()
logger = logging.getLogger(__name__)

# Directory where backend stores uploaded recordings
RECORDINGS_DIR = Path("recordings")
RECORDINGS_DIR.mkdir(exist_ok=True)

async def trigger_gemini_processing(meeting_id: str):
    """Background task wrapper that manages its own db session."""
    logger.info(f"Background task starting for meeting {meeting_id}")
    async with AsyncSessionLocal() as session:
        # We need to wait a tiny bit to ensure the commit from the route has finished
        await asyncio.sleep(1) 
        await process_meeting(session, meeting_id)

@router.post("/upload")
async def upload_audio(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    meeting_id: str = Form(None),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Receives bilateral audio recording (.wav or .ogg) from the companion app.
    Saves it securely inside a user-specific folder and updates the Meeting DB.
    Triggers Gemini background processing automatically.
    """
    if not (file.filename.endswith(".wav") or file.filename.endswith(".ogg")):
        raise HTTPException(status_code=400, detail="Only .wav or .ogg files are supported")

    # Create a user-specific folder for privacy
    user_folder = RECORDINGS_DIR / str(current_user.id)
    user_folder.mkdir(exist_ok=True)

    safe_meeting_id = meeting_id or f"unlinked_{uuid.uuid4().hex[:8]}"
    save_path = user_folder / f"{safe_meeting_id}_{file.filename}"

    # Save the file to disk
    try:
        with save_path.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save audio file: {str(e)}")

    # Save to PostgreSQL
    # If no meeting URL was provided, we just create a generic one
    new_meeting = Meeting(
        title=f"Auto-Recorded Meeting {datetime.utcnow().strftime('%Y-%m-%d %H:%M')}",
        url="https://meet.google.com/companion-upload",
        platform=PlatformType.GOOGLE_MEET,
        status=MeetingStatus.COMPLETED,
        user_id=current_user.id,
        audio_path=str(save_path),
        processing_status=ProcessingStatus.UPLOADING # Transitioning to processing soon
    )
    db.add(new_meeting)
    await db.commit()
    await db.refresh(new_meeting)

    print(f"✅ Received audio from User {current_user.username} for meeting {safe_meeting_id}")
    
    # Trigger Whisper transcription background task
    background_tasks.add_task(trigger_gemini_processing, str(new_meeting.id))

    return {
        "status": "success",
        "message": "Audio dumped securely",
        "meeting_id": str(new_meeting.id),
        "filename": save_path.name,
        "owner": current_user.username
    }


