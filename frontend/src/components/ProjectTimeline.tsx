/**
 * ProjectTimeline — Activity feed for project phase updates
 */
import React from 'react';
import { Box, Typography, Paper, Chip } from '@mui/material';
import { PhaseUpdate, ProjectPhase } from '@/api/projects';

const PHASE_COLORS: Record<ProjectPhase, string> = {
    discovery: '#8B5CF6',
    design: '#EC4899',
    build: '#F59E0B',
    review: '#10B981',
    launch: '#3B82F6',
};

const PHASE_ICONS: Record<ProjectPhase, string> = {
    discovery: '🔍',
    design: '🎨',
    build: '🔨',
    review: '🔎',
    launch: '🚀',
};

interface ProjectTimelineProps {
    updates: PhaseUpdate[];
    showPhaseFilter?: boolean;
}

function formatTimeAgo(dateStr: string): string {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
}

export default function ProjectTimeline({ updates }: ProjectTimelineProps) {
    if (!updates || updates.length === 0) {
        return (
            <Box
                sx={{
                    textAlign: 'center',
                    py: 6,
                    color: 'text.secondary',
                }}
            >
                <Typography variant="h5" sx={{ mb: 1 }}>
                    📝
                </Typography>
                <Typography variant="body2">No updates yet. Add your first phase update!</Typography>
            </Box>
        );
    }

    return (
        <Box sx={{ position: 'relative', pl: 4 }}>
            {/* Vertical timeline line */}
            <Box
                sx={{
                    position: 'absolute',
                    left: 15,
                    top: 8,
                    bottom: 8,
                    width: 2,
                    bgcolor: '#E5E7EB',
                    borderRadius: 1,
                }}
            />

            {updates.map((update, idx) => {
                const color = PHASE_COLORS[update.phase] || '#6B7280';
                const icon = PHASE_ICONS[update.phase] || '📌';

                return (
                    <Box
                        key={update.id}
                        sx={{
                            position: 'relative',
                            mb: 3,
                            '&:last-child': { mb: 0 },
                        }}
                    >
                        {/* Timeline dot */}
                        <Box
                            sx={{
                                position: 'absolute',
                                left: -25,
                                top: 12,
                                width: 24,
                                height: 24,
                                borderRadius: '50%',
                                bgcolor: color,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxShadow: `0 0 0 4px white, 0 2px 8px ${color}44`,
                                zIndex: 1,
                                fontSize: 12,
                            }}
                        >
                            {icon}
                        </Box>

                        {/* Update card */}
                        <Paper
                            elevation={0}
                            sx={{
                                p: 2.5,
                                ml: 1,
                                borderRadius: 3,
                                border: '1px solid',
                                borderColor: 'divider',
                                transition: 'all 0.2s ease',
                                '&:hover': {
                                    borderColor: `${color}44`,
                                    boxShadow: `0 2px 12px ${color}11`,
                                },
                            }}
                        >
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                                <Box sx={{ flex: 1 }}>
                                    <Typography variant="subtitle2" fontWeight={700} sx={{ color: 'text.primary' }}>
                                        {update.title}
                                    </Typography>
                                </Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, ml: 2, flexShrink: 0 }}>
                                    {update.progress_delta > 0 && (
                                        <Chip
                                            label={`+${update.progress_delta}%`}
                                            size="small"
                                            sx={{
                                                fontWeight: 700,
                                                fontSize: '0.7rem',
                                                color: color,
                                                bgcolor: `${color}15`,
                                                height: 22,
                                            }}
                                        />
                                    )}
                                    <Chip
                                        label={update.phase.charAt(0).toUpperCase() + update.phase.slice(1)}
                                        size="small"
                                        sx={{
                                            fontWeight: 600,
                                            fontSize: '0.65rem',
                                            color: color,
                                            bgcolor: `${color}10`,
                                            height: 20,
                                        }}
                                    />
                                </Box>
                            </Box>

                            {update.description && (
                                <Typography
                                    variant="body2"
                                    color="text.secondary"
                                    sx={{ lineHeight: 1.6, mb: 1 }}
                                >
                                    {update.description}
                                </Typography>
                            )}

                            <Typography variant="caption" color="text.disabled">
                                {formatTimeAgo(update.created_at)}
                            </Typography>
                        </Paper>
                    </Box>
                );
            })}
        </Box>
    );
}
