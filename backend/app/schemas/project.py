"""
Project Schemas — Pydantic models for project API request/response
"""
from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional, List
from uuid import UUID

from app.models.project import ProjectPhase, ProjectStatus


# ── Request Schemas ───────────────────────────────────────────────────────────

class ProjectCreate(BaseModel):
    """Create a new project"""
    name: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    client_name: str = Field(..., min_length=1, max_length=200)
    client_email: Optional[str] = None
    tags: List[str] = Field(default_factory=list)
    deadline: Optional[datetime] = None
    priority: int = Field(0, ge=0, le=2)


class ProjectUpdate(BaseModel):
    """Update an existing project"""
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    description: Optional[str] = None
    client_name: Optional[str] = Field(None, min_length=1, max_length=200)
    client_email: Optional[str] = None
    tags: Optional[List[str]] = None
    deadline: Optional[datetime] = None
    priority: Optional[int] = Field(None, ge=0, le=2)
    status: Optional[ProjectStatus] = None


class PhaseUpdateCreate(BaseModel):
    """Add a progress update to a project phase"""
    phase: ProjectPhase
    title: str = Field(..., min_length=1, max_length=300)
    description: Optional[str] = None
    progress_delta: int = Field(0, ge=0, le=100)
    attachments: List[str] = Field(default_factory=list)


class MeetingLinkCreate(BaseModel):
    """Link a meeting to a project"""
    meeting_id: str
    notes: Optional[str] = None
    action_items: List[dict] = Field(default_factory=list)


class PhaseAdvance(BaseModel):
    """Advance project to next phase"""
    notes: Optional[str] = None  # Optional reason/notes for the transition


# ── Response Schemas ──────────────────────────────────────────────────────────

class PhaseUpdateResponse(BaseModel):
    """Phase update in response"""
    id: UUID
    project_id: UUID
    phase: ProjectPhase
    title: str
    description: Optional[str]
    progress_delta: int
    attachments: List[str]
    created_by: UUID
    created_at: datetime

    class Config:
        from_attributes = True


class MeetingLinkResponse(BaseModel):
    """Meeting-project link in response"""
    id: UUID
    meeting_id: str
    project_id: UUID
    notes: Optional[str]
    action_items: list
    created_at: datetime

    class Config:
        from_attributes = True


class ProjectResponse(BaseModel):
    """Full project response"""
    id: UUID
    name: str
    description: Optional[str]
    client_name: str
    client_email: Optional[str]
    current_phase: ProjectPhase
    status: ProjectStatus
    phase_progress: dict
    tags: list
    deadline: Optional[datetime]
    priority: int
    user_id: UUID
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ProjectDetailResponse(ProjectResponse):
    """Project with nested phase updates and meeting links"""
    phase_updates: List[PhaseUpdateResponse] = []
    meeting_links: List[MeetingLinkResponse] = []


class ProjectListResponse(BaseModel):
    """Paginated project list"""
    projects: List[ProjectResponse]
    total: int
    page: int
    page_size: int


class ProjectStatsResponse(BaseModel):
    """Dashboard stats for projects"""
    total_projects: int
    active_projects: int
    completed_projects: int
    phase_distribution: dict  # {"discovery": 2, "design": 1, ...}
