import React, { useState } from 'react';
import {
    Dialog,
    DialogContent,
    Typography,
    Box,
    Button,
    IconButton,
    Tabs,
    Tab,
    Divider,
    Paper,
    Zoom,
    Tooltip,
    useTheme,
    alpha,
} from '@mui/material';
import {
    AutoAwesome,
    Assignment,
    Description,
    Close,
    ContentCopy,
    CheckCircle,
    AccessTime,
    Groups,
    Lightbulb,
} from '@mui/icons-material';
import { Meeting } from '../api/meetings';

interface AISummaryDialogProps {
    open: boolean;
    meeting: Meeting | null;
    onClose: () => void;
}

const AISummaryDialog: React.FC<AISummaryDialogProps> = ({ open, meeting, onClose }) => {
    const theme = useTheme();
    const [activeTab, setActiveTab] = useState(0);
    const [copied, setCopied] = useState(false);

    if (!meeting) return null;

    let actionItems: string[] = [];
    try {
        if (meeting.action_items) {
            actionItems = JSON.parse(meeting.action_items);
        }
    } catch (e) {
        console.error("Failed to parse action items", e);
    }

    const handleCopy = () => {
        const textToCopy = `
Meeting: ${meeting.title}
Summary: ${meeting.summary || 'N/A'}

Action Items:
${actionItems.map((item, i) => `${i + 1}. ${item}`).join('\n')}
        `.trim();

        navigator.clipboard.writeText(textToCopy);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="md"
            fullWidth
            TransitionComponent={Zoom}
            PaperProps={{
                sx: {
                    borderRadius: 5,
                    overflow: 'hidden',
                    bgcolor: 'background.paper',
                    boxShadow: '0 20px 40px rgba(0,0,0,0.15)',
                    backgroundImage: 'none',
                }
            }}
        >
            {/* Premium Gradient Header */}
            <Box
                sx={{
                    position: 'relative',
                    background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #c084fc 100%)',
                    p: 4,
                    color: 'white',
                    overflow: 'hidden',
                }}
            >
                {/* Decorative background glow circles */}
                <Box sx={{ position: 'absolute', top: '-50%', left: '-20%', width: 250, height: 250, borderRadius: '50%', background: 'rgba(255,255,255,0.15)', filter: 'blur(40px)' }} />
                <Box sx={{ position: 'absolute', bottom: '-50%', right: '-10%', width: 200, height: 200, borderRadius: '50%', background: 'rgba(192, 132, 252, 0.3)', filter: 'blur(30px)' }} />

                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', position: 'relative', zIndex: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Box
                            sx={{
                                bgcolor: 'rgba(255, 255, 255, 0.2)',
                                p: 1.5,
                                borderRadius: 3,
                                backdropFilter: 'blur(10px)',
                                display: 'flex',
                                boxShadow: '0 8px 32px 0 rgba(31, 38, 135, 0.15)',
                                border: '1px solid rgba(255,255,255,0.18)',
                            }}
                        >
                            <AutoAwesome sx={{ fontSize: 32, animation: 'pulse 2s infinite' }} />
                        </Box>
                        <Box>
                            <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 2, color: 'rgba(255,255,255,0.8)' }}>
                                AI Copilot Insights
                            </Typography>
                            <Typography variant="h4" fontWeight="800" sx={{ mt: 0.5, lineHeight: 1.2 }}>
                                {meeting.title}
                            </Typography>
                        </Box>
                    </Box>
                    <IconButton onClick={onClose} sx={{ color: 'rgba(255,255,255,0.8)', '&:hover': { color: 'white', bgcolor: 'rgba(255,255,255,0.1)' } }}>
                        <Close />
                    </IconButton>
                </Box>

                {/* Dashboard Stats Panel inside Header */}
                <Box
                    sx={{
                        display: 'flex',
                        gap: 4,
                        mt: 4,
                        position: 'relative',
                        zIndex: 1,
                        bgcolor: 'rgba(255, 255, 255, 0.1)',
                        p: 2,
                        borderRadius: 3,
                        backdropFilter: 'blur(5px)',
                        border: '1px solid rgba(255,255,255,0.1)',
                    }}
                >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <AccessTime sx={{ color: 'rgba(255,255,255,0.8)' }} />
                        <Box>
                            <Typography variant="caption" display="block" sx={{ color: 'rgba(255,255,255,0.6)' }}>Duration</Typography>
                            <Typography variant="body2" fontWeight="bold">{meeting.duration_minutes} Minutes</Typography>
                        </Box>
                    </Box>
                    <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(255,255,255,0.2)' }} />
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Groups sx={{ color: 'rgba(255,255,255,0.8)' }} />
                        <Box>
                            <Typography variant="caption" display="block" sx={{ color: 'rgba(255,255,255,0.6)' }}>Platform</Typography>
                            <Typography variant="body2" fontWeight="bold" sx={{ textTransform: 'capitalize' }}>
                                {meeting.platform.replace('_', ' ')}
                            </Typography>
                        </Box>
                    </Box>
                    <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(255,255,255,0.2)' }} />
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Assignment sx={{ color: 'rgba(255,255,255,0.8)' }} />
                        <Box>
                            <Typography variant="caption" display="block" sx={{ color: 'rgba(255,255,255,0.6)' }}>Action Items</Typography>
                            <Typography variant="body2" fontWeight="bold">{actionItems.length} Identified</Typography>
                        </Box>
                    </Box>
                </Box>
            </Box>

            {/* Navigation Tabs */}
            <Box sx={{ borderBottom: 1, borderColor: 'divider', bgcolor: 'grey.50', px: 3 }}>
                <Tabs
                    value={activeTab}
                    onChange={(_, val) => setActiveTab(val)}
                    textColor="secondary"
                    indicatorColor="secondary"
                    sx={{
                        '& .MuiTab-root': {
                            fontWeight: 'bold',
                            textTransform: 'none',
                            fontSize: '1rem',
                            py: 2,
                        }
                    }}
                >
                    <Tab label="Overview" icon={<Description sx={{ fontSize: 20 }} />} iconPosition="start" />
                    <Tab label="Action Items" icon={<Assignment sx={{ fontSize: 20 }} />} iconPosition="start" />
                    <Tab label="Full Transcript" icon={<Lightbulb sx={{ fontSize: 20 }} />} iconPosition="start" />
                </Tabs>
            </Box>

            <DialogContent sx={{ p: 4, bgcolor: 'background.paper', minHeight: 350 }}>
                {/* TAB 1: OVERVIEW */}
                {activeTab === 0 && (
                    <Box sx={{ animation: 'fadeIn 0.5s ease' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                            <Typography variant="h5" fontWeight="800" color="text.primary" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <AutoAwesome sx={{ color: '#7c3aed' }} />
                                Meeting Summary
                            </Typography>
                            <Tooltip title={copied ? "Copied!" : "Copy Summary"}>
                                <Button
                                    variant="outlined"
                                    onClick={handleCopy}
                                    startIcon={copied ? <CheckCircle /> : <ContentCopy />}
                                    sx={{
                                        borderRadius: 2,
                                        textTransform: 'none',
                                        fontWeight: 'bold',
                                        color: copied ? 'success.main' : 'primary.main',
                                        borderColor: copied ? 'success.main' : 'primary.main',
                                    }}
                                >
                                    {copied ? "Copied!" : "Share Summary"}
                                </Button>
                            </Tooltip>
                        </Box>

                        {meeting.summary ? (
                            <Paper
                                elevation={0}
                                sx={{
                                    p: 3,
                                    borderRadius: 4,
                                    border: '1px solid',
                                    borderColor: 'divider',
                                    bgcolor: 'rgba(249, 250, 251, 0.7)',
                                    lineHeight: 1.8,
                                    fontSize: '1.05rem',
                                    color: 'text.primary',
                                    boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)',
                                }}
                            >
                                {meeting.summary}
                            </Paper>
                        ) : (
                            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                                <AutoAwesome sx={{ fontSize: 48, color: 'grey.300', mb: 2 }} />
                                <Typography variant="h6">Generating Summary...</Typography>
                                <Typography variant="body2">AI is transcribing and summarizing this meeting. Please check back in a moment.</Typography>
                            </Box>
                        )}
                    </Box>
                )}

                {/* TAB 2: ACTION ITEMS */}
                {activeTab === 1 && (
                    <Box sx={{ animation: 'fadeIn 0.5s ease' }}>
                        <Typography variant="h5" fontWeight="800" color="text.primary" sx={{ mb: 3, display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Assignment sx={{ color: '#7c3aed' }} />
                            Action Items & Deliverables
                        </Typography>

                        {actionItems.length > 0 ? (
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                {actionItems.map((item, idx) => (
                                    <Paper
                                        key={idx}
                                        elevation={0}
                                        sx={{
                                            p: 2.5,
                                            borderRadius: 3,
                                            border: '1px solid',
                                            borderColor: 'rgba(59, 130, 246, 0.15)',
                                            bgcolor: 'rgba(239, 246, 255, 0.5)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 2.5,
                                            transition: 'transform 0.2s',
                                            '&:hover': {
                                                transform: 'translateX(6px)',
                                                bgcolor: 'rgba(239, 246, 255, 0.8)',
                                            }
                                        }}
                                    >
                                        <Box
                                            sx={{
                                                bgcolor: '#3b82f6',
                                                color: 'white',
                                                width: 32,
                                                height: 32,
                                                borderRadius: '50%',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                fontWeight: 'bold',
                                                boxShadow: '0 4px 10px rgba(59, 130, 246, 0.3)'
                                            }}
                                        >
                                            {idx + 1}
                                        </Box>
                                        <Typography variant="body1" fontWeight="600" sx={{ color: '#1e3a8a', flexGrow: 1 }}>
                                            {item}
                                        </Typography>
                                    </Paper>
                                ))}
                            </Box>
                        ) : (
                            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                                <CheckCircle sx={{ fontSize: 48, color: 'success.light', mb: 2 }} />
                                <Typography variant="h6">All Clear!</Typography>
                                <Typography variant="body2">No specific action items were detected in this meeting.</Typography>
                            </Box>
                        )}
                    </Box>
                )}

                {/* TAB 3: TRANSCRIPT */}
                {activeTab === 2 && (
                    <Box sx={{ animation: 'fadeIn 0.5s ease' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                            <Typography variant="h5" fontWeight="800" color="text.primary" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Lightbulb sx={{ color: '#7c3aed' }} />
                                Word-for-Word Transcript
                            </Typography>
                        </Box>

                        {meeting.transcript ? (
                            <Paper
                                elevation={0}
                                sx={{
                                    p: 3,
                                    borderRadius: 4,
                                    border: '1px solid',
                                    borderColor: 'divider',
                                    bgcolor: '#f8fafc',
                                    maxHeight: 380,
                                    overflowY: 'auto',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 2,
                                    boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.05)',
                                }}
                            >
                                {meeting.transcript.split('\n').map((line, idx) => {
                                    // Parse timestamps and speakers elegantly if they exist e.g. "[00:15] Sarah:"
                                    const match = line.match(/^(\[\d{2}:\d{2}\])\s+([^:]+):(.*)$/);
                                    if (match) {
                                        const [_, time, speaker, text] = match;
                                        return (
                                            <Box key={idx} sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                    <Typography variant="caption" sx={{ bgcolor: 'rgba(0,0,0,0.06)', px: 1, py: 0.2, borderRadius: 1, fontWeight: 'bold', color: 'text.secondary' }}>
                                                        {time}
                                                    </Typography>
                                                    <Typography variant="subtitle2" fontWeight="800" sx={{ color: '#4f46e5' }}>
                                                        {speaker}
                                                    </Typography>
                                                </Box>
                                                <Typography variant="body2" sx={{ pl: 1, color: 'text.primary', fontSize: '0.95rem' }}>
                                                    {text.trim()}
                                                </Typography>
                                            </Box>
                                        );
                                    }
                                    return (
                                        <Typography key={idx} variant="body2" sx={{ color: 'text.primary', fontSize: '0.95rem' }}>
                                            {line}
                                        </Typography>
                                    );
                                })}
                            </Paper>
                        ) : (
                            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                                <Lightbulb sx={{ fontSize: 48, color: 'grey.300', mb: 2 }} />
                                <Typography variant="h6">Transcript unavailable</Typography>
                                <Typography variant="body2">The audio could not be transcribed or has not finished processing.</Typography>
                            </Box>
                        )}
                    </Box>
                )}
            </DialogContent>
        </Dialog>
    );
};

export default AISummaryDialog;
