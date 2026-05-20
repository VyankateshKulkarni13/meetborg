"""
MeetingProjectLink Model
Associates meetings with projects for cross-referencing
"""
from sqlalchemy import Column, String, Text, ForeignKey
from sqlalchemy.dialects.postgresql import UUID, JSON
from sqlalchemy.orm import relationship
import uuid

from app.db.base import Base, TimestampMixin


class MeetingProjectLink(Base, TimestampMixin):
    """Links a meeting to a project with optional notes and action items"""

    __tablename__ = "meeting_project_links"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    meeting_id = Column(
        String, ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False
    )
    project_id = Column(
        UUID(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )

    # Context
    notes = Column(Text, nullable=True)
    action_items = Column(JSON, default=list)  # [{"task": "...", "assignee": "...", "done": false}]

    # Relationships
    meeting = relationship("Meeting")
    project = relationship("Project", back_populates="meeting_links")

    def __repr__(self):
        return f"<MeetingProjectLink(meeting={self.meeting_id}, project={self.project_id})>"
