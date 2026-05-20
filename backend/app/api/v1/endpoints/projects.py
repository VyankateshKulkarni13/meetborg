"""
Project API Endpoints
CRUD operations for projects, phase tracking, and meeting linking
"""
from fastapi import APIRouter, Depends, HTTPException, status, Body
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func
from typing import Optional, List
from datetime import datetime

from app.db.session import get_db
from app.models.project import Project, ProjectPhase, ProjectStatus, PHASE_ORDER
from app.models.phase_update import PhaseUpdate
from app.models.meeting_project_link import MeetingProjectLink
from app.models.meeting import Meeting
from app.models.user import User
from app.schemas.project import (
    ProjectCreate,
    ProjectUpdate,
    ProjectResponse,
    ProjectDetailResponse,
    ProjectListResponse,
    ProjectStatsResponse,
    PhaseUpdateCreate,
    PhaseUpdateResponse,
    MeetingLinkCreate,
    MeetingLinkResponse,
    PhaseAdvance,
)
from app.core.security import get_current_user

router = APIRouter()


# ── Project CRUD ──────────────────────────────────────────────────────────────

@router.post("", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
async def create_project(
    data: ProjectCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new project in Discovery phase"""
    project = Project(
        name=data.name,
        description=data.description,
        client_name=data.client_name,
        client_email=data.client_email,
        tags=data.tags,
        deadline=data.deadline,
        priority=data.priority,
        user_id=current_user.id,
        current_phase=ProjectPhase.DISCOVERY,
        status=ProjectStatus.ACTIVE,
        phase_progress={p.value: 0 for p in ProjectPhase},
    )
    db.add(project)
    await db.commit()
    await db.refresh(project)
    return project


@router.get("", response_model=ProjectListResponse)
async def list_projects(
    skip: int = 0,
    limit: int = 50,
    status_filter: Optional[ProjectStatus] = None,
    phase_filter: Optional[ProjectPhase] = None,
    search: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List projects with optional filters"""
    query = select(Project).where(Project.user_id == current_user.id)

    if status_filter:
        query = query.where(Project.status == status_filter)
    if phase_filter:
        query = query.where(Project.current_phase == phase_filter)
    if search:
        query = query.where(
            Project.name.ilike(f"%{search}%")
            | Project.client_name.ilike(f"%{search}%")
        )

    # Count
    count_q = select(func.count()).select_from(query.subquery())
    total = (await db.execute(count_q)).scalar() or 0

    # Fetch
    query = query.order_by(Project.priority.desc(), Project.created_at.desc())
    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    projects = result.scalars().all()

    return ProjectListResponse(
        projects=projects,
        total=total,
        page=skip // limit + 1 if limit > 0 else 1,
        page_size=limit,
    )


@router.get("/stats", response_model=ProjectStatsResponse)
async def get_project_stats(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get dashboard statistics for projects"""
    base = select(Project).where(Project.user_id == current_user.id)

    total_result = await db.execute(base)
    all_projects = total_result.scalars().all()

    total = len(all_projects)
    active = sum(1 for p in all_projects if p.status == ProjectStatus.ACTIVE)
    completed = sum(1 for p in all_projects if p.status == ProjectStatus.COMPLETED)
    phase_dist = {}
    for phase in ProjectPhase:
        phase_dist[phase.value] = sum(
            1 for p in all_projects
            if p.current_phase == phase and p.status == ProjectStatus.ACTIVE
        )

    return ProjectStatsResponse(
        total_projects=total,
        active_projects=active,
        completed_projects=completed,
        phase_distribution=phase_dist,
    )


@router.get("/{project_id}", response_model=ProjectDetailResponse)
async def get_project(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get project details with phase updates and linked meetings"""
    result = await db.execute(
        select(Project).where(
            and_(Project.id == project_id, Project.user_id == current_user.id)
        )
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Project not found")

    # Eagerly load relationships
    updates_result = await db.execute(
        select(PhaseUpdate)
        .where(PhaseUpdate.project_id == project.id)
        .order_by(PhaseUpdate.created_at.desc())
    )
    links_result = await db.execute(
        select(MeetingProjectLink)
        .where(MeetingProjectLink.project_id == project.id)
        .order_by(MeetingProjectLink.created_at.desc())
    )

    return ProjectDetailResponse(
        **{c.name: getattr(project, c.name) for c in Project.__table__.columns},
        phase_updates=updates_result.scalars().all(),
        meeting_links=links_result.scalars().all(),
    )


@router.put("/{project_id}", response_model=ProjectResponse)
async def update_project(
    project_id: str,
    data: ProjectUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update project fields"""
    result = await db.execute(
        select(Project).where(
            and_(Project.id == project_id, Project.user_id == current_user.id)
        )
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Project not found")

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(project, field, value)

    await db.commit()
    await db.refresh(project)
    return project


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_project(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete a project"""
    result = await db.execute(
        select(Project).where(
            and_(Project.id == project_id, Project.user_id == current_user.id)
        )
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Project not found")

    await db.delete(project)
    await db.commit()


# ── Phase Management ─────────────────────────────────────────────────────────

@router.post("/{project_id}/phase-update", response_model=PhaseUpdateResponse, status_code=status.HTTP_201_CREATED)
async def add_phase_update(
    project_id: str,
    data: PhaseUpdateCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Add a progress update to a project phase"""
    result = await db.execute(
        select(Project).where(
            and_(Project.id == project_id, Project.user_id == current_user.id)
        )
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Project not found")

    # Create the update
    update = PhaseUpdate(
        project_id=project.id,
        phase=data.phase,
        title=data.title,
        description=data.description,
        progress_delta=data.progress_delta,
        attachments=data.attachments,
        created_by=current_user.id,
    )
    db.add(update)

    # Update phase progress
    progress = dict(project.phase_progress or {})
    current = progress.get(data.phase.value, 0)
    progress[data.phase.value] = min(100, current + data.progress_delta)
    project.phase_progress = progress

    await db.commit()
    await db.refresh(update)
    return update


@router.put("/{project_id}/advance-phase", response_model=ProjectResponse)
async def advance_phase(
    project_id: str,
    data: Optional[PhaseAdvance] = Body(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Move project to the next phase"""
    result = await db.execute(
        select(Project).where(
            and_(Project.id == project_id, Project.user_id == current_user.id)
        )
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Project not found")

    current_idx = PHASE_ORDER.index(project.current_phase)
    if current_idx >= len(PHASE_ORDER) - 1:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Project is already in the final phase (Launch)"
        )

    # Mark current phase as 100%
    progress = dict(project.phase_progress or {})
    progress[project.current_phase.value] = 100
    project.phase_progress = progress

    # Advance
    next_phase = PHASE_ORDER[current_idx + 1]
    project.current_phase = next_phase

    # Auto-log the transition
    note_text = data.notes if data else None
    transition_update = PhaseUpdate(
        project_id=project.id,
        phase=next_phase,
        title=f"Phase advanced to {next_phase.value.title()}",
        description=note_text or f"Project moved from {PHASE_ORDER[current_idx].value} to {next_phase.value}",
        progress_delta=0,
        attachments=[],
        created_by=current_user.id,
    )
    db.add(transition_update)

    # If advancing to Launch and it completes, optionally mark completed
    if next_phase == ProjectPhase.LAUNCH:
        progress[ProjectPhase.LAUNCH.value] = 0  # Start launch at 0
        project.phase_progress = progress

    await db.commit()
    await db.refresh(project)
    return project


@router.get("/{project_id}/timeline", response_model=List[PhaseUpdateResponse])
async def get_project_timeline(
    project_id: str,
    phase: Optional[ProjectPhase] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get chronological timeline of phase updates"""
    # Verify ownership
    proj_result = await db.execute(
        select(Project).where(
            and_(Project.id == project_id, Project.user_id == current_user.id)
        )
    )
    if not proj_result.scalar_one_or_none():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Project not found")

    query = (
        select(PhaseUpdate)
        .where(PhaseUpdate.project_id == project_id)
        .order_by(PhaseUpdate.created_at.desc())
    )
    if phase:
        query = query.where(PhaseUpdate.phase == phase)

    result = await db.execute(query)
    return result.scalars().all()


# ── Meeting Linking ──────────────────────────────────────────────────────────

@router.post("/{project_id}/link-meeting", response_model=MeetingLinkResponse, status_code=status.HTTP_201_CREATED)
async def link_meeting(
    project_id: str,
    data: MeetingLinkCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Link a meeting to a project"""
    # Verify project ownership
    proj_result = await db.execute(
        select(Project).where(
            and_(Project.id == project_id, Project.user_id == current_user.id)
        )
    )
    if not proj_result.scalar_one_or_none():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Project not found")

    # Verify meeting ownership
    mtg_result = await db.execute(
        select(Meeting).where(
            and_(Meeting.id == data.meeting_id, Meeting.user_id == current_user.id)
        )
    )
    if not mtg_result.scalar_one_or_none():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Meeting not found")

    link = MeetingProjectLink(
        meeting_id=data.meeting_id,
        project_id=project_id,
        notes=data.notes,
        action_items=data.action_items,
    )
    db.add(link)
    await db.commit()
    await db.refresh(link)
    return link


@router.delete("/{project_id}/link-meeting/{link_id}", status_code=status.HTTP_204_NO_CONTENT)
async def unlink_meeting(
    project_id: str,
    link_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Remove a meeting-project link"""
    # Verify project ownership
    proj_result = await db.execute(
        select(Project).where(
            and_(Project.id == project_id, Project.user_id == current_user.id)
        )
    )
    if not proj_result.scalar_one_or_none():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Project not found")

    result = await db.execute(
        select(MeetingProjectLink).where(
            and_(
                MeetingProjectLink.id == link_id,
                MeetingProjectLink.project_id == project_id,
            )
        )
    )
    link = result.scalar_one_or_none()
    if not link:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Link not found")

    await db.delete(link)
    await db.commit()
