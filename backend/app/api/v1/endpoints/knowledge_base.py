"""
Knowledge Base API Endpoints
Access extracted meeting data: transcript, summary, decisions, action items, topics, requirements.
"""
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List

from app.db.session import get_db
from app.core.security import get_current_user
from app.models.meeting import Meeting
from app.models.knowledge_base import (
    TranscriptSegment,
    MeetingSummary,
    MeetingParticipant,
    MeetingDecision,
    MeetingActionItem,
    MeetingTopic,
    MeetingRequirement,
)
from app.schemas.knowledge_base import (
    TranscriptSegmentResponse,
    MeetingSummaryResponse,
    MeetingParticipantResponse,
    MeetingDecisionResponse,
    MeetingActionItemResponse,
    MeetingTopicResponse,
    MeetingRequirementResponse,
    KnowledgeBaseFullResponse,
    ActionItemUpdate,
)
from app.services.gemini_processor import process_meeting

router = APIRouter()


# ── Helper ────────────────────────────────────────────────────────────────────

async def _get_meeting_or_404(meeting_id: str, db: AsyncSession) -> Meeting:
    result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    return meeting


# ── Process meeting audio ─────────────────────────────────────────────────────

async def _process_in_background(meeting_id: str):
    """Background task: process meeting audio with Gemini."""
    from app.db.session import AsyncSessionLocal
    async with AsyncSessionLocal() as db:
        success = await process_meeting(db, meeting_id)
        if success:
            print(f"[KB] ✅ Meeting {meeting_id} processed successfully")
        else:
            print(f"[KB] ❌ Meeting {meeting_id} processing failed")


@router.post("/{meeting_id}/process", status_code=202)
async def trigger_processing(
    meeting_id: str,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Trigger Gemini processing for a meeting's audio."""
    meeting = await _get_meeting_or_404(meeting_id, db)

    if meeting.processing_status == "processing":
        raise HTTPException(status_code=409, detail="Meeting is already being processed")

    if meeting.processing_status == "completed":
        raise HTTPException(status_code=409, detail="Meeting already processed. Delete and reprocess if needed.")

    background_tasks.add_task(_process_in_background, meeting_id)
    return {"status": "processing", "message": f"Processing started for meeting {meeting_id}"}


# ── Get full knowledge base ──────────────────────────────────────────────────

@router.get("/{meeting_id}/knowledge", response_model=KnowledgeBaseFullResponse)
async def get_full_knowledge_base(
    meeting_id: str,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Get the complete knowledge base for a meeting in a single response."""
    meeting = await _get_meeting_or_404(meeting_id, db)

    # Summary
    summary_result = await db.execute(
        select(MeetingSummary).where(MeetingSummary.meeting_id == meeting_id)
    )
    summary = summary_result.scalar_one_or_none()

    # Participants
    parts_result = await db.execute(
        select(MeetingParticipant).where(MeetingParticipant.meeting_id == meeting_id)
    )
    participants = parts_result.scalars().all()

    # Decisions
    dec_result = await db.execute(
        select(MeetingDecision).where(MeetingDecision.meeting_id == meeting_id)
    )
    decisions = dec_result.scalars().all()

    # Action items
    ai_result = await db.execute(
        select(MeetingActionItem).where(MeetingActionItem.meeting_id == meeting_id)
    )
    action_items = ai_result.scalars().all()

    # Topics
    topic_result = await db.execute(
        select(MeetingTopic).where(MeetingTopic.meeting_id == meeting_id)
    )
    topics = topic_result.scalars().all()

    # Requirements
    req_result = await db.execute(
        select(MeetingRequirement).where(MeetingRequirement.meeting_id == meeting_id)
    )
    requirements = req_result.scalars().all()

    # Transcript segments
    seg_result = await db.execute(
        select(TranscriptSegment)
        .where(TranscriptSegment.meeting_id == meeting_id)
        .order_by(TranscriptSegment.start_seconds)
    )
    segments = seg_result.scalars().all()

    return KnowledgeBaseFullResponse(
        processing_status=meeting.processing_status or "pending",
        processed_at=meeting.processed_at,
        summary=summary,
        participants=list(participants),
        decisions=list(decisions),
        action_items=list(action_items),
        topics=list(topics),
        requirements=list(requirements),
        transcript_segments=list(segments),
    )


# ── Individual endpoints ──────────────────────────────────────────────────────

@router.get("/{meeting_id}/transcript", response_model=List[TranscriptSegmentResponse])
async def get_transcript(
    meeting_id: str,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Get all transcript segments for a meeting, ordered by time."""
    await _get_meeting_or_404(meeting_id, db)
    result = await db.execute(
        select(TranscriptSegment)
        .where(TranscriptSegment.meeting_id == meeting_id)
        .order_by(TranscriptSegment.start_seconds)
    )
    return result.scalars().all()


@router.get("/{meeting_id}/summary", response_model=MeetingSummaryResponse)
async def get_summary(
    meeting_id: str,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Get the meeting summary."""
    await _get_meeting_or_404(meeting_id, db)
    result = await db.execute(
        select(MeetingSummary).where(MeetingSummary.meeting_id == meeting_id)
    )
    summary = result.scalar_one_or_none()
    if not summary:
        raise HTTPException(status_code=404, detail="Summary not available. Process the meeting first.")
    return summary


@router.get("/{meeting_id}/decisions", response_model=List[MeetingDecisionResponse])
async def get_decisions(
    meeting_id: str,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Get all decisions made in a meeting."""
    await _get_meeting_or_404(meeting_id, db)
    result = await db.execute(
        select(MeetingDecision).where(MeetingDecision.meeting_id == meeting_id)
    )
    return result.scalars().all()


@router.get("/{meeting_id}/action-items", response_model=List[MeetingActionItemResponse])
async def get_action_items(
    meeting_id: str,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Get all action items from a meeting."""
    await _get_meeting_or_404(meeting_id, db)
    result = await db.execute(
        select(MeetingActionItem).where(MeetingActionItem.meeting_id == meeting_id)
    )
    return result.scalars().all()


@router.get("/{meeting_id}/topics", response_model=List[MeetingTopicResponse])
async def get_topics(
    meeting_id: str,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Get all discussion topics from a meeting."""
    await _get_meeting_or_404(meeting_id, db)
    result = await db.execute(
        select(MeetingTopic).where(MeetingTopic.meeting_id == meeting_id)
    )
    return result.scalars().all()


@router.get("/{meeting_id}/requirements", response_model=List[MeetingRequirementResponse])
async def get_requirements(
    meeting_id: str,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Get all extracted requirements (UI, features, APIs) from a meeting."""
    await _get_meeting_or_404(meeting_id, db)
    result = await db.execute(
        select(MeetingRequirement).where(MeetingRequirement.meeting_id == meeting_id)
    )
    return result.scalars().all()


# ── Update action item status ────────────────────────────────────────────────

@router.patch("/action-items/{item_id}", response_model=MeetingActionItemResponse)
async def update_action_item(
    item_id: str,
    update: ActionItemUpdate,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Update an action item's status or priority."""
    result = await db.execute(
        select(MeetingActionItem).where(MeetingActionItem.id == item_id)
    )
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Action item not found")

    if update.status is not None:
        item.status = update.status
    if update.priority is not None:
        item.priority = update.priority

    await db.commit()
    await db.refresh(item)
    return item
