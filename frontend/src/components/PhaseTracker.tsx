/**
 * PhaseTracker — Visual 5-phase pipeline component
 * Shows Discovery → Design → Build → Review → Launch with progress
 */
import React from 'react';
import { Box, Typography, Tooltip } from '@mui/material';
import { ProjectPhase } from '@/api/projects';

const PHASES: { key: ProjectPhase; label: string; icon: string; color: string }[] = [
    { key: 'discovery', label: 'Discovery', icon: '🔍', color: '#8B5CF6' },
    { key: 'design', label: 'Design', icon: '🎨', color: '#EC4899' },
    { key: 'build', label: 'Build', icon: '🔨', color: '#F59E0B' },
    { key: 'review', label: 'Review', icon: '🔎', color: '#10B981' },
    { key: 'launch', label: 'Launch', icon: '🚀', color: '#3B82F6' },
];

interface PhaseTrackerProps {
    currentPhase: ProjectPhase;
    phaseProgress: Record<string, number>;
    onPhaseClick?: (phase: ProjectPhase) => void;
    compact?: boolean;
}

export default function PhaseTracker({
    currentPhase,
    phaseProgress,
    onPhaseClick,
    compact = false,
}: PhaseTrackerProps) {
    const currentIdx = PHASES.findIndex((p) => p.key === currentPhase);

    return (
        <Box sx={{ width: '100%', py: compact ? 1 : 2 }}>
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    position: 'relative',
                }}
            >
                {PHASES.map((phase, idx) => {
                    const progress = phaseProgress[phase.key] ?? 0;
                    const isActive = idx === currentIdx;
                    const isCompleted = idx < currentIdx || progress === 100;
                    const isFuture = idx > currentIdx;

                    return (
                        <React.Fragment key={phase.key}>
                            {/* Connector line */}
                            {idx > 0 && (
                                <Box
                                    sx={{
                                        flex: 1,
                                        height: 3,
                                        mx: compact ? 0.5 : 1,
                                        borderRadius: 2,
                                        background: isCompleted || isActive
                                            ? `linear-gradient(90deg, ${PHASES[idx - 1].color}, ${phase.color})`
                                            : '#E5E7EB',
                                        transition: 'background 0.5s ease',
                                    }}
                                />
                            )}

                            {/* Phase node */}
                            <Tooltip
                                title={`${phase.label}: ${progress}% complete`}
                                arrow
                                placement="top"
                            >
                                <Box
                                    onClick={() => onPhaseClick?.(phase.key)}
                                    sx={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        cursor: onPhaseClick ? 'pointer' : 'default',
                                        position: 'relative',
                                        transition: 'transform 0.2s ease',
                                        '&:hover': onPhaseClick
                                            ? { transform: 'translateY(-2px)' }
                                            : {},
                                    }}
                                >
                                    {/* Circle */}
                                    <Box
                                        sx={{
                                            width: compact ? 40 : 56,
                                            height: compact ? 40 : 56,
                                            borderRadius: '50%',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            position: 'relative',
                                            background: isCompleted
                                                ? phase.color
                                                : isActive
                                                ? `linear-gradient(135deg, ${phase.color}22, ${phase.color}44)`
                                                : '#F3F4F6',
                                            border: isActive
                                                ? `3px solid ${phase.color}`
                                                : isCompleted
                                                ? 'none'
                                                : '2px solid #E5E7EB',
                                            boxShadow: isActive
                                                ? `0 0 0 4px ${phase.color}22, 0 4px 12px ${phase.color}33`
                                                : isCompleted
                                                ? `0 2px 8px ${phase.color}44`
                                                : 'none',
                                            transition: 'all 0.3s ease',
                                        }}
                                    >
                                        {isCompleted && !isActive ? (
                                            <Typography
                                                sx={{
                                                    fontSize: compact ? 16 : 22,
                                                    color: 'white',
                                                    fontWeight: 'bold',
                                                }}
                                            >
                                                ✓
                                            </Typography>
                                        ) : (
                                            <Typography
                                                sx={{
                                                    fontSize: compact ? 16 : 22,
                                                    filter: isFuture ? 'grayscale(1) opacity(0.4)' : 'none',
                                                }}
                                            >
                                                {phase.icon}
                                            </Typography>
                                        )}

                                        {/* Progress ring for active phase */}
                                        {isActive && progress > 0 && (
                                            <Box
                                                sx={{
                                                    position: 'absolute',
                                                    inset: -3,
                                                    borderRadius: '50%',
                                                    background: `conic-gradient(${phase.color} ${progress * 3.6}deg, transparent 0deg)`,
                                                    mask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), black calc(100% - 3px))',
                                                    WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), black calc(100% - 3px))',
                                                }}
                                            />
                                        )}
                                    </Box>

                                    {/* Label */}
                                    {!compact && (
                                        <Typography
                                            sx={{
                                                mt: 1,
                                                fontSize: '0.75rem',
                                                fontWeight: isActive ? 700 : 500,
                                                color: isFuture
                                                    ? 'text.disabled'
                                                    : isActive
                                                    ? phase.color
                                                    : 'text.secondary',
                                                textAlign: 'center',
                                                whiteSpace: 'nowrap',
                                            }}
                                        >
                                            {phase.label}
                                        </Typography>
                                    )}

                                    {/* Progress percentage */}
                                    {!compact && isActive && (
                                        <Typography
                                            sx={{
                                                fontSize: '0.65rem',
                                                fontWeight: 700,
                                                color: phase.color,
                                                mt: 0.25,
                                            }}
                                        >
                                            {progress}%
                                        </Typography>
                                    )}
                                </Box>
                            </Tooltip>
                        </React.Fragment>
                    );
                })}
            </Box>
        </Box>
    );
}
