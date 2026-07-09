"""
Gemini Meeting Audio Processor
Sends meeting audio to Gemini API and extracts structured knowledge base data.
"""
import json
import logging
import os
import httpx
from datetime import datetime
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.config import settings
from app.models.meeting import Meeting, ProcessingStatus
from app.models.knowledge_base import (
    TranscriptSegment,
    MeetingSummary,
    MeetingParticipant,
    MeetingDecision,
    MeetingActionItem,
    MeetingTopic,
    MeetingRequirement,
)

logger = logging.getLogger(__name__)

GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta"
GEMINI_MODEL = "gemini-2.5-flash"

EXTRACTION_PROMPT = """
You are an expert meeting analyst. Analyze this meeting audio and extract structured information.

Return a valid JSON object with EXACTLY these sections. Do NOT wrap in markdown code blocks.

{
  "segments": [
    {
      "speaker_label": "Speaker 1",
      "speaker_name": "Name if detectable from conversation, otherwise null",
      "start_seconds": 0.0,
      "end_seconds": 10.5,
      "original_text": "exact words spoken in original language",
      "english_text": "English translation (same as original if already English)",
      "language": "en"
    }
  ],

  "summary": {
    "executive_summary": "3-5 sentence overview of the meeting",
    "key_points": ["point 1", "point 2", "point 3"],
    "meeting_type": "standup|planning|review|brainstorm|client_call|general",
    "overall_sentiment": "productive|tense|casual|urgent|neutral",
    "duration_minutes": 30,
    "languages_used": ["en"]
  },

  "participants": [
    {
      "speaker_label": "Speaker 1",
      "identified_name": "Name or null",
      "speaking_time_seconds": 120.0,
      "segment_count": 15,
      "primary_language": "en"
    }
  ],

  "decisions": [
    {
      "decision_text": "Always in English - what was decided",
      "original_text": "original language if non-English, otherwise same",
      "decided_by": "Speaker name or null",
      "context": "Brief surrounding discussion for clarity",
      "timestamp_seconds": 125.0,
      "confidence": "high|medium|low"
    }
  ],

  "action_items": [
    {
      "task_description": "Always in English - what needs to be done",
      "original_text": "original language if non-English",
      "assignee": "Person name or null",
      "deadline_mentioned": "by Friday, next sprint, ASAP, or null",
      "priority": "high|medium|low"
    }
  ],

  "topics": [
    {
      "topic_name": "Short topic label e.g. Authentication",
      "summary": "What was discussed about this topic",
      "start_seconds": 60.0,
      "end_seconds": 180.0,
      "keywords": ["JWT", "OAuth", "login"]
    }
  ],

  "requirements": [
    {
      "requirement_type": "ui_page|feature|api_endpoint|database|integration",
      "title": "Login Page",
      "description": "Detailed description of the requirement",
      "components": ["email_input", "password_field", "google_sso_button"],
      "acceptance_criteria": ["Must work on mobile", "Support Google SSO"],
      "references": ["similar to Notion login"],
      "priority": "high|medium|low"
    }
  ]
}

MULTILINGUAL RULES:
- If audio contains non-English speech, transcribe in the original language AND provide an English translation
- For code-switching (e.g., Hindi-English mix like "Yeh flow React mein banana hai"), transcribe the mixed text AND provide pure English translation
- ALL extracted data (decisions, action_items, requirements, summaries) MUST be in English
- Detect language per segment: "en"=English, "hi"=Hindi, "mr"=Marathi, "hi-en"=Hindi-English mix, etc.
- If a speaker's name is mentioned in conversation, use it as speaker_name

IMPORTANT:
- Return ONLY the JSON object, no markdown formatting, no explanation
- If no decisions/action_items/requirements were discussed, return empty arrays []
- Be thorough - extract EVERY decision and action item, even minor ones
- For requirements, focus on anything that describes what to build (UI, features, APIs)
"""


async def upload_audio_to_gemini(audio_path: str, api_key: str) -> Optional[str]:
    """Upload audio file to Gemini File API and return file URI."""
    upload_url = f"https://generativelanguage.googleapis.com/upload/v1beta/files?key={api_key}"

    file_size = os.path.getsize(audio_path)
    logger.info(f"[GEMINI] Uploading audio: {audio_path} ({file_size / 1024 / 1024:.1f} MB)")

    ext = os.path.splitext(audio_path)[1].lower()
    mime_map = {".wav": "audio/wav", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".webm": "audio/webm"}
    mime_type = mime_map.get(ext, "audio/wav")

    async with httpx.AsyncClient(timeout=300) as client:
        # Start resumable upload
        start_resp = await client.post(
            upload_url,
            headers={
                "X-Goog-Upload-Protocol": "resumable",
                "X-Goog-Upload-Command": "start",
                "X-Goog-Upload-Header-Content-Length": str(file_size),
                "X-Goog-Upload-Header-Content-Type": mime_type,
                "Content-Type": "application/json",
            },
            json={"file": {"display_name": os.path.basename(audio_path)}},
        )
        upload_uri = start_resp.headers.get("X-Goog-Upload-URL")
        if not upload_uri:
            logger.error(f"[GEMINI] Failed to get upload URI: {start_resp.text}")
            return None

        # Upload the file
        with open(audio_path, "rb") as f:
            file_data = f.read()

        upload_resp = await client.post(
            upload_uri,
            headers={
                "X-Goog-Upload-Command": "upload, finalize",
                "X-Goog-Upload-Offset": "0",
                "Content-Length": str(file_size),
            },
            content=file_data,
        )

        if upload_resp.status_code != 200:
            logger.error(f"[GEMINI] Upload failed: {upload_resp.text}")
            return None

        file_info = upload_resp.json().get("file", {})
        file_uri = file_info.get("uri")
        logger.info(f"[GEMINI] Upload complete: {file_uri}")
        return file_uri


async def extract_meeting_data(file_uri: str, api_key: str, mime_type: str = "audio/wav") -> Optional[dict]:
    """Send uploaded audio to Gemini for structured extraction."""
    generate_url = f"{GEMINI_API_URL}/models/{GEMINI_MODEL}:generateContent?key={api_key}"

    payload = {
        "contents": [
            {
                "parts": [
                    {"file_data": {"mime_type": mime_type, "file_uri": file_uri}},
                    {"text": EXTRACTION_PROMPT},
                ]
            }
        ],
        "generationConfig": {
            "temperature": 0.1,
            "responseMimeType": "application/json",
        },
    }

    logger.info("[GEMINI] Sending extraction request...")

    async with httpx.AsyncClient(timeout=600) as client:
        resp = await client.post(generate_url, json=payload)

        if resp.status_code != 200:
            logger.error(f"[GEMINI] API error {resp.status_code}: {resp.text[:500]}")
            return None

        result = resp.json()

    try:
        text = result["candidates"][0]["content"]["parts"][0]["text"]
        text = text.strip()
        if text.startswith("```"):
            text = text.split("\n", 1)[1]
        if text.endswith("```"):
            text = text.rsplit("```", 1)[0]
        text = text.strip()

        data = json.loads(text)
        logger.info(f"[GEMINI] Extraction complete: {len(data.get('segments', []))} segments, "
                     f"{len(data.get('decisions', []))} decisions, "
                     f"{len(data.get('action_items', []))} action items")
        return data

    except (KeyError, IndexError, json.JSONDecodeError) as e:
        logger.error(f"[GEMINI] Failed to parse response: {e}")
        logger.debug(f"[GEMINI] Raw response: {json.dumps(result, indent=2)[:2000]}")
        return None


async def save_to_knowledge_base(db: AsyncSession, meeting_id: str, data: dict) -> bool:
    """Parse Gemini response and insert into all knowledge base tables."""
    try:
        # 1. Transcript segments
        for seg in data.get("segments", []):
            db.add(TranscriptSegment(
                meeting_id=meeting_id,
                speaker_label=seg.get("speaker_label", "Unknown"),
                speaker_name=seg.get("speaker_name"),
                start_seconds=seg.get("start_seconds"),
                end_seconds=seg.get("end_seconds"),
                original_text=seg.get("original_text", ""),
                english_text=seg.get("english_text", seg.get("original_text", "")),
                language=seg.get("language", "en"),
            ))

        # 2. Meeting summary
        summary = data.get("summary", {})
        if summary:
            db.add(MeetingSummary(
                meeting_id=meeting_id,
                executive_summary=summary.get("executive_summary", "No summary available"),
                key_points=summary.get("key_points", []),
                meeting_type=summary.get("meeting_type"),
                overall_sentiment=summary.get("overall_sentiment"),
                duration_minutes=summary.get("duration_minutes"),
                languages_used=summary.get("languages_used", ["en"]),
            ))

        # 3. Participants
        for p in data.get("participants", []):
            db.add(MeetingParticipant(
                meeting_id=meeting_id,
                speaker_label=p.get("speaker_label", "Unknown"),
                identified_name=p.get("identified_name"),
                speaking_time_seconds=p.get("speaking_time_seconds", 0),
                segment_count=p.get("segment_count", 0),
                primary_language=p.get("primary_language", "en"),
            ))

        # 4. Decisions
        for d in data.get("decisions", []):
            db.add(MeetingDecision(
                meeting_id=meeting_id,
                decision_text=d.get("decision_text", ""),
                original_text=d.get("original_text"),
                decided_by=d.get("decided_by"),
                context=d.get("context"),
                timestamp_seconds=d.get("timestamp_seconds"),
                confidence=d.get("confidence", "medium"),
            ))

        # 5. Topics
        topic_map = {}
        for i, t in enumerate(data.get("topics", [])):
            topic = MeetingTopic(
                meeting_id=meeting_id,
                topic_name=t.get("topic_name", "General"),
                summary=t.get("summary"),
                start_seconds=t.get("start_seconds"),
                end_seconds=t.get("end_seconds"),
                keywords=t.get("keywords", []),
            )
            db.add(topic)
            await db.flush()
            topic_map[i] = topic.id

        # 6. Action items
        for ai_data in data.get("action_items", []):
            db.add(MeetingActionItem(
                meeting_id=meeting_id,
                task_description=ai_data.get("task_description", ""),
                original_text=ai_data.get("original_text"),
                assignee=ai_data.get("assignee"),
                deadline_mentioned=ai_data.get("deadline_mentioned"),
                priority=ai_data.get("priority", "medium"),
                status="pending",
            ))

        # 7. Requirements
        for req in data.get("requirements", []):
            db.add(MeetingRequirement(
                meeting_id=meeting_id,
                requirement_type=req.get("requirement_type", "feature"),
                title=req.get("title", "Untitled"),
                description=req.get("description"),
                components=req.get("components", []),
                acceptance_criteria=req.get("acceptance_criteria", []),
                references=req.get("references", []),
                priority=req.get("priority", "medium"),
            ))

        await db.commit()
        logger.info(f"[GEMINI] Knowledge base saved for meeting {meeting_id}")
        return True

    except Exception as e:
        await db.rollback()
        logger.error(f"[GEMINI] Failed to save knowledge base: {e}")
        return False


async def process_meeting(db: AsyncSession, meeting_id: str) -> bool:
    """
    Full pipeline: upload audio -> extract with Gemini -> save to DB.
    Returns True if successful.
    """
    api_key = settings.GEMINI_API_KEY
    if not api_key:
        logger.error("[GEMINI] GEMINI_API_KEY not configured")
        return False

    # Get meeting
    result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
    meeting = result.scalar_one_or_none()
    if not meeting:
        logger.error(f"[GEMINI] Meeting {meeting_id} not found")
        return False

    # Find audio file
    audio_path = meeting.audio_path
    if not audio_path or not os.path.exists(audio_path):
        audio_path = os.path.join(settings.RECORDINGS_PATH, meeting_id, "audio.ogg")
        if not os.path.exists(audio_path):
            audio_path = os.path.join(settings.RECORDINGS_PATH, meeting_id, "audio.wav")
            if not os.path.exists(audio_path):
                logger.error(f"[GEMINI] Audio file not found: {audio_path}")
                meeting.processing_status = ProcessingStatus.FAILED
                await db.commit()
                return False

    ext = os.path.splitext(audio_path)[1].lower()
    mime_type = "audio/ogg" if ext == ".ogg" else "audio/wav"

    # Mark as processing
    meeting.processing_status = ProcessingStatus.PROCESSING_GEMINI
    await db.commit()

    logger.info(f"[GEMINI] Processing meeting {meeting_id}: {audio_path}")

    # Step 1: Upload audio
    file_uri = await upload_audio_to_gemini(audio_path, api_key)
    if not file_uri:
        meeting.processing_status = ProcessingStatus.FAILED
        await db.commit()
        return False

    # Step 2: Extract structured data
    data = await extract_meeting_data(file_uri, api_key, mime_type=mime_type)
    if not data:
        meeting.processing_status = ProcessingStatus.FAILED
        await db.commit()
        return False

    # Step 3: Save to knowledge base
    success = await save_to_knowledge_base(db, meeting_id, data)

    # Update meeting status
    if success:
        meeting.processing_status = ProcessingStatus.COMPLETED
        meeting.processed_at = datetime.utcnow()
    else:
        meeting.processing_status = ProcessingStatus.FAILED

    await db.commit()
    return success
