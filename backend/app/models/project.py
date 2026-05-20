"""
Project Model
Tracks projects through 5 phases: Discovery → Design → Build → Review → Launch
"""
from sqlalchemy import Column, String, Text, DateTime, Integer, ForeignKey, Enum as SQLEnum
from sqlalchemy.dialects.postgresql import UUID, JSON
from sqlalchemy.orm import relationship
import uuid
import enum

from app.db.base import Base, TimestampMixin


class ProjectPhase(str, enum.Enum):
    """5-phase project lifecycle"""
    DISCOVERY = "discovery"       # Phase 1: Requirements gathering
    DESIGN = "design"             # Phase 2: UI/UX design
    BUILD = "build"               # Phase 3: Development
    REVIEW = "review"             # Phase 4: QA and testing
    LAUNCH = "launch"             # Phase 5: Deployment


class ProjectStatus(str, enum.Enum):
    """Project status"""
    ACTIVE = "active"
    ON_HOLD = "on_hold"
    COMPLETED = "completed"
    ARCHIVED = "archived"


# Phase ordering for advancement logic
PHASE_ORDER = [
    ProjectPhase.DISCOVERY,
    ProjectPhase.DESIGN,
    ProjectPhase.BUILD,
    ProjectPhase.REVIEW,
    ProjectPhase.LAUNCH,
]


class Project(Base, TimestampMixin):
    """Project model with 5-phase tracking"""

    __tablename__ = "projects"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(200), nullable=False, index=True)
    description = Column(Text, nullable=True)
    client_name = Column(String(200), nullable=False)
    client_email = Column(String(255), nullable=True)

    # Phase tracking
    current_phase = Column(
        SQLEnum(ProjectPhase), default=ProjectPhase.DISCOVERY, nullable=False
    )
    status = Column(
        SQLEnum(ProjectStatus), default=ProjectStatus.ACTIVE, nullable=False
    )
    # Per-phase progress: {"discovery": 100, "design": 45, "build": 0, ...}
    phase_progress = Column(
        JSON, default=lambda: {p.value: 0 for p in ProjectPhase}, nullable=False
    )

    # Metadata
    tags = Column(JSON, default=list)  # ["web", "mobile", "ai"]
    deadline = Column(DateTime, nullable=True)
    priority = Column(Integer, default=0)  # 0=normal, 1=high, 2=urgent

    # Owner
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    user = relationship("User", back_populates="projects")

    # Relationships
    phase_updates = relationship(
        "PhaseUpdate", back_populates="project", cascade="all, delete-orphan",
        order_by="PhaseUpdate.created_at.desc()"
    )
    meeting_links = relationship(
        "MeetingProjectLink", back_populates="project", cascade="all, delete-orphan"
    )

    def __repr__(self):
        return f"<Project(name={self.name}, phase={self.current_phase}, status={self.status})>"
