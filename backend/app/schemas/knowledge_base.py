"""
Knowledge Base Response Schemas
Pydantic models for API responses.
"""
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class TranscriptSegmentResponse(BaseModel):
    id: str
    speaker_label: str
    speaker_name: Optional[str] = None
    start_seconds: Optional[float] = None
    end_seconds: Optional[float] = None
    original_text: str
    english_text: str
    language: str = "en"

    class Config:
        from_attributes = True


class MeetingSummaryResponse(BaseModel):
    id: str
    executive_summary: str
    key_points: List[str] = []
    meeting_type: Optional[str] = None
    overall_sentiment: Optional[str] = None
    duration_minutes: Optional[int] = None
    languages_used: List[str] = []

    class Config:
        from_attributes = True


class MeetingParticipantResponse(BaseModel):
    id: str
    speaker_label: str
    identified_name: Optional[str] = None
    speaking_time_seconds: float = 0
    segment_count: int = 0
    primary_language: str = "en"

    class Config:
        from_attributes = True


class MeetingDecisionResponse(BaseModel):
    id: str
    decision_text: str
    original_text: Optional[str] = None
    decided_by: Optional[str] = None
    context: Optional[str] = None
    timestamp_seconds: Optional[float] = None
    confidence: str = "medium"

    class Config:
        from_attributes = True


class MeetingActionItemResponse(BaseModel):
    id: str
    task_description: str
    original_text: Optional[str] = None
    assignee: Optional[str] = None
    deadline_mentioned: Optional[str] = None
    priority: str = "medium"
    status: str = "pending"
    decision_id: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ActionItemUpdate(BaseModel):
    """Schema for updating action item status."""
    status: Optional[str] = None     # "pending", "in_progress", "done"
    priority: Optional[str] = None   # "high", "medium", "low"


class MeetingTopicResponse(BaseModel):
    id: str
    topic_name: str
    summary: Optional[str] = None
    start_seconds: Optional[float] = None
    end_seconds: Optional[float] = None
    keywords: List[str] = []

    class Config:
        from_attributes = True


class MeetingRequirementResponse(BaseModel):
    id: str
    requirement_type: str
    title: str
    description: Optional[str] = None
    components: List[str] = []
    acceptance_criteria: List[str] = []
    references: List[str] = []
    priority: str = "medium"
    topic_id: Optional[str] = None

    class Config:
        from_attributes = True


class KnowledgeBaseFullResponse(BaseModel):
    """Complete knowledge base for a meeting — all data in one response."""
    processing_status: str
    processed_at: Optional[datetime] = None
    summary: Optional[MeetingSummaryResponse] = None
    participants: List[MeetingParticipantResponse] = []
    decisions: List[MeetingDecisionResponse] = []
    action_items: List[MeetingActionItemResponse] = []
    topics: List[MeetingTopicResponse] = []
    requirements: List[MeetingRequirementResponse] = []
    transcript_segments: List[TranscriptSegmentResponse] = []
