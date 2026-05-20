"""
PhaseUpdate Model
Activity log entries for project phase progress
"""
from sqlalchemy import Column, String, Text, Integer, ForeignKey, Enum as SQLEnum
from sqlalchemy.dialects.postgresql import UUID, JSON
from sqlalchemy.orm import relationship
import uuid

from app.db.base import Base, TimestampMixin
from app.models.project import ProjectPhase


class PhaseUpdate(Base, TimestampMixin):
    """Records progress updates within each phase of a project"""

    __tablename__ = "phase_updates"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    # Which project & phase
    project_id = Column(
        UUID(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    phase = Column(SQLEnum(ProjectPhase), nullable=False)

    # Update details
    title = Column(String(300), nullable=False)
    description = Column(Text, nullable=True)
    progress_delta = Column(Integer, default=0)  # e.g., +15 percent

    # Optional attachments (file paths or URLs)
    attachments = Column(JSON, default=list)

    # Who created this update
    created_by = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)

    # Relationships
    project = relationship("Project", back_populates="phase_updates")
    author = relationship("User", foreign_keys=[created_by])

    def __repr__(self):
        return f"<PhaseUpdate(project={self.project_id}, phase={self.phase}, title={self.title})>"
