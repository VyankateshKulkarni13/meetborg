/**
 * ProjectCard — Card component for the projects list grid
 */
import React from 'react';
import { Box, Paper, Typography, Chip, IconButton, Menu, MenuItem } from '@mui/material';
import { MoreVert as MoreIcon } from '@mui/icons-material';
import PhaseTracker from './PhaseTracker';
import { Project, ProjectPhase } from '@/api/projects';

const PHASE_COLORS: Record<ProjectPhase, string> = {
    discovery: '#8B5CF6',
    design: '#EC4899',
    build: '#F59E0B',
    review: '#10B981',
    launch: '#3B82F6',
};

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
    active: { label: 'Active', color: '#059669', bg: '#D1FAE5' },
    on_hold: { label: 'On Hold', color: '#D97706', bg: '#FEF3C7' },
    completed: { label: 'Completed', color: '#2563EB', bg: '#DBEAFE' },
    archived: { label: 'Archived', color: '#6B7280', bg: '#F3F4F6' },
};

const PRIORITY_LABELS = ['Normal', 'High', 'Urgent'];
const PRIORITY_COLORS = ['#6B7280', '#F59E0B', '#EF4444'];

interface ProjectCardProps {
    project: Project;
    onClick: (project: Project) => void;
    onEdit?: (project: Project) => void;
    onDelete?: (project: Project) => void;
}

export default function ProjectCard({ project, onClick, onEdit, onDelete }: ProjectCardProps) {
    const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
    const statusCfg = STATUS_CONFIG[project.status] || STATUS_CONFIG.active;
    const phaseColor = PHASE_COLORS[project.current_phase] || '#6B7280';

    const overallProgress = Object.values(project.phase_progress || {}).reduce(
        (sum, v) => sum + (v || 0),
        0
    ) / 5;

    return (
        <Paper
            elevation={0}
            onClick={() => onClick(project)}
            sx={{
                p: 3,
                borderRadius: 4,
                border: '1px solid',
                borderColor: 'divider',
                cursor: 'pointer',
                transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                position: 'relative',
                overflow: 'hidden',
                '&:hover': {
                    borderColor: phaseColor,
                    boxShadow: `0 8px 24px -4px ${phaseColor}22`,
                    transform: 'translateY(-3px)',
                },
                '&::before': {
                    content: '""',
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    height: 4,
                    background: `linear-gradient(90deg, ${phaseColor}, ${phaseColor}88)`,
                },
            }}
        >
            {/* Header */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography
                        variant="h6"
                        fontWeight={700}
                        noWrap
                        sx={{ fontSize: '1.05rem', color: 'text.primary' }}
                    >
                        {project.name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" noWrap sx={{ mt: 0.25 }}>
                        {project.client_name}
                    </Typography>
                </Box>
                <IconButton
                    size="small"
                    onClick={(e) => {
                        e.stopPropagation();
                        setAnchorEl(e.currentTarget);
                    }}
                    sx={{ ml: 1 }}
                >
                    <MoreIcon fontSize="small" />
                </IconButton>
                <Menu
                    anchorEl={anchorEl}
                    open={Boolean(anchorEl)}
                    onClose={(e: any) => {
                        e?.stopPropagation?.();
                        setAnchorEl(null);
                    }}
                    onClick={(e) => e.stopPropagation()}
                >
                    {onEdit && (
                        <MenuItem
                            onClick={(e) => {
                                e.stopPropagation();
                                setAnchorEl(null);
                                onEdit(project);
                            }}
                        >
                            ✏️ Edit
                        </MenuItem>
                    )}
                    {onDelete && (
                        <MenuItem
                            onClick={(e) => {
                                e.stopPropagation();
                                setAnchorEl(null);
                                onDelete(project);
                            }}
                            sx={{ color: 'error.main' }}
                        >
                            🗑️ Delete
                        </MenuItem>
                    )}
                </Menu>
            </Box>

            {/* Phase Tracker (compact) */}
            <PhaseTracker
                currentPhase={project.current_phase}
                phaseProgress={project.phase_progress}
                compact
            />

            {/* Tags & Status */}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 2, alignItems: 'center' }}>
                <Chip
                    label={statusCfg.label}
                    size="small"
                    sx={{
                        fontWeight: 700,
                        fontSize: '0.7rem',
                        color: statusCfg.color,
                        bgcolor: statusCfg.bg,
                        height: 22,
                    }}
                />
                <Chip
                    label={project.current_phase.charAt(0).toUpperCase() + project.current_phase.slice(1)}
                    size="small"
                    sx={{
                        fontWeight: 600,
                        fontSize: '0.7rem',
                        color: phaseColor,
                        bgcolor: `${phaseColor}15`,
                        height: 22,
                    }}
                />
                {project.priority > 0 && (
                    <Chip
                        label={PRIORITY_LABELS[project.priority]}
                        size="small"
                        sx={{
                            fontWeight: 700,
                            fontSize: '0.65rem',
                            color: 'white',
                            bgcolor: PRIORITY_COLORS[project.priority],
                            height: 22,
                        }}
                    />
                )}
                {project.tags?.slice(0, 2).map((tag) => (
                    <Chip
                        key={tag}
                        label={tag}
                        size="small"
                        variant="outlined"
                        sx={{ fontSize: '0.65rem', height: 20, borderRadius: 1 }}
                    />
                ))}
            </Box>

            {/* Footer: progress bar + deadline */}
            <Box sx={{ mt: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={600}>
                        Overall {Math.round(overallProgress)}%
                    </Typography>
                    {project.deadline && (
                        <Typography variant="caption" color="text.secondary">
                            📅 {new Date(project.deadline).toLocaleDateString()}
                        </Typography>
                    )}
                </Box>
                <Box
                    sx={{
                        height: 6,
                        borderRadius: 3,
                        bgcolor: '#F3F4F6',
                        overflow: 'hidden',
                    }}
                >
                    <Box
                        sx={{
                            height: '100%',
                            borderRadius: 3,
                            width: `${overallProgress}%`,
                            background: `linear-gradient(90deg, ${phaseColor}, ${phaseColor}CC)`,
                            transition: 'width 0.5s ease',
                        }}
                    />
                </Box>
            </Box>
        </Paper>
    );
}
