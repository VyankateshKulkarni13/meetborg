"""
Knowledge Base Models
Stores structured information extracted from meeting audio by Gemini.
"""
from sqlalchemy import Column, String, Integer, Float, Text, DateTime, ForeignKey, JSON
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from datetime import datetime
from app.db.base import Base
import uuid


class TranscriptSegment(Base):
    """Individual speech segments — who said what, when."""

    __tablename__ = "transcript_segments"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    meeting_id = Column(String, ForeignKey("meetings.id"), nullable=False, index=True)
    speaker_label = Column(String, nullable=False)
    speaker_name = Column(String, nullable=True)
    start_seconds = Column(Float, nullable=True)
    end_seconds = Column(Float, nullable=True)
    original_text = Column(Text, nullable=False)
    english_text = Column(Text, nullable=False)
    language = Column(String, default="en")
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    meeting = relationship("Meeting", backref="transcript_segments")


class MeetingSummary(Base):
    """Executive overview — one per meeting."""

    __tablename__ = "meeting_summaries"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    meeting_id = Column(String, ForeignKey("meetings.id"), nullable=False, unique=True)
    executive_summary = Column(Text, nullable=False)
    key_points = Column(JSON, default=list)
    meeting_type = Column(String, nullable=True)
    overall_sentiment = Column(String, nullable=True)
    duration_minutes = Column(Integer, nullable=True)
    languages_used = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    meeting = relationship("Meeting", backref="summary")


class MeetingParticipant(Base):
    """Detected speakers and their contributions."""

    __tablename__ = "meeting_participants"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    meeting_id = Column(String, ForeignKey("meetings.id"), nullable=False, index=True)
    speaker_label = Column(String, nullable=False)
    identified_name = Column(String, nullable=True)
    speaking_time_seconds = Column(Float, default=0)
    segment_count = Column(Integer, default=0)
    primary_language = Column(String, default="en")
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    meeting = relationship("Meeting", backref="participants")


class MeetingDecision(Base):
    """Decisions made during the meeting."""

    __tablename__ = "meeting_decisions"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    meeting_id = Column(String, ForeignKey("meetings.id"), nullable=False, index=True)
    decision_text = Column(Text, nullable=False)
    original_text = Column(Text, nullable=True)
    decided_by = Column(String, nullable=True)
    context = Column(Text, nullable=True)
    timestamp_seconds = Column(Float, nullable=True)
    confidence = Column(String, default="medium")
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    meeting = relationship("Meeting", backref="decisions")


class MeetingActionItem(Base):
    """Tasks assigned during the meeting."""

    __tablename__ = "meeting_action_items"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    meeting_id = Column(String, ForeignKey("meetings.id"), nullable=False, index=True)
    task_description = Column(Text, nullable=False)
    original_text = Column(Text, nullable=True)
    assignee = Column(String, nullable=True)
    deadline_mentioned = Column(String, nullable=True)
    priority = Column(String, default="medium")
    status = Column(String, default="pending")
    decision_id = Column(String, ForeignKey("meeting_decisions.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    meeting = relationship("Meeting", backref="action_items")
    decision = relationship("MeetingDecision", backref="action_items")


class MeetingTopic(Base):
    """Discussion topics/themes within a meeting."""

    __tablename__ = "meeting_topics"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    meeting_id = Column(String, ForeignKey("meetings.id"), nullable=False, index=True)
    topic_name = Column(String, nullable=False)
    summary = Column(Text, nullable=True)
    start_seconds = Column(Float, nullable=True)
    end_seconds = Column(Float, nullable=True)
    keywords = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    meeting = relationship("Meeting", backref="topics")


class MeetingRequirement(Base):
    """Feature/UI/technical requirements extracted from discussion."""

    __tablename__ = "meeting_requirements"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    meeting_id = Column(String, ForeignKey("meetings.id"), nullable=False, index=True)
    requirement_type = Column(String, nullable=False)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    components = Column(JSON, default=list)
    acceptance_criteria = Column(JSON, default=list)
    references = Column(JSON, default=list)
    priority = Column(String, default="medium")
    topic_id = Column(String, ForeignKey("meeting_topics.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    meeting = relationship("Meeting", backref="requirements")
    topic = relationship("MeetingTopic", backref="requirements")
