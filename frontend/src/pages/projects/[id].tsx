/**
 * Project Detail Page
 * Full view with phase pipeline, timeline, linked meetings, and management
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
    Container, Typography, Button, Box, Paper, Grid, TextField,
    Dialog, DialogTitle, DialogContent, DialogActions,
    Chip, Alert, Snackbar, CircularProgress, IconButton, Divider,
    Select, MenuItem, FormControl, InputLabel, Tabs, Tab,
} from '@mui/material';
import {
    ArrowBack, Edit, Delete, NavigateNext,
    Add as AddIcon, Link as LinkIcon,
} from '@mui/icons-material';
import DashboardLayout from '@/components/DashboardLayout';
import PhaseTracker from '@/components/PhaseTracker';
import ProjectTimeline from '@/components/ProjectTimeline';
import {
    projectsAPI, ProjectDetail, ProjectPhase, PhaseUpdate as PhaseUpdateType,
} from '@/api/projects';
import { useRouter } from 'next/router';

const PHASE_OPTIONS: { value: ProjectPhase; label: string }[] = [
    { value: 'discovery', label: '🔍 Discovery' },
    { value: 'design', label: '🎨 Design' },
    { value: 'build', label: '🔨 Build' },
    { value: 'review', label: '🔎 Review' },
    { value: 'launch', label: '🚀 Launch' },
];

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
    active: { label: 'Active', color: '#059669', bg: '#D1FAE5' },
    on_hold: { label: 'On Hold', color: '#D97706', bg: '#FEF3C7' },
    completed: { label: 'Completed', color: '#2563EB', bg: '#DBEAFE' },
    archived: { label: 'Archived', color: '#6B7280', bg: '#F3F4F6' },
};

export default function ProjectDetailPage() {
    const router = useRouter();
    const { id } = router.query;

    const [project, setProject] = useState<ProjectDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState(0);

    // Dialogs
    const [updateOpen, setUpdateOpen] = useState(false);
    const [advanceOpen, setAdvanceOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);

    // Form state
    const [updateForm, setUpdateForm] = useState({
        phase: '' as ProjectPhase,
        title: '',
        description: '',
        progress_delta: 10,
    });
    const [advanceNotes, setAdvanceNotes] = useState('');
    const [editForm, setEditForm] = useState({
        name: '',
        description: '',
        client_name: '',
        client_email: '',
        tags: '',
        status: '' as string,
    });

    const [submitting, setSubmitting] = useState(false);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const loadProject = useCallback(async () => {
        if (!id) return;
        setLoading(true);
        try {
            const data = await projectsAPI.get(id as string);
            setProject(data);
        } catch {
            setErrorMsg('Failed to load project');
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        loadProject();
    }, [loadProject]);

    // Pre-fill edit form when project loads
    useEffect(() => {
        if (project) {
            setEditForm({
                name: project.name,
                description: project.description || '',
                client_name: project.client_name,
                client_email: project.client_email || '',
                tags: (project.tags || []).join(', '),
                status: project.status,
            });
            setUpdateForm((prev) => ({ ...prev, phase: project.current_phase }));
        }
    }, [project]);

    const handleAddUpdate = async () => {
        if (!updateForm.title.trim()) {
            setErrorMsg('Title is required');
            return;
        }
        setSubmitting(true);
        try {
            await projectsAPI.addPhaseUpdate(id as string, {
                phase: updateForm.phase,
                title: updateForm.title.trim(),
                description: updateForm.description.trim() || undefined,
                progress_delta: updateForm.progress_delta,
            });
            setSuccessMsg('Phase update added!');
            setUpdateOpen(false);
            setUpdateForm({ phase: project?.current_phase || 'discovery', title: '', description: '', progress_delta: 10 });
            loadProject();
        } catch (err: any) {
            setErrorMsg(err.response?.data?.detail || 'Failed to add update');
        } finally {
            setSubmitting(false);
        }
    };

    const handleAdvancePhase = async () => {
        setSubmitting(true);
        try {
            await projectsAPI.advancePhase(id as string, advanceNotes.trim() || undefined);
            setSuccessMsg('Phase advanced!');
            setAdvanceOpen(false);
            setAdvanceNotes('');
            loadProject();
        } catch (err: any) {
            setErrorMsg(err.response?.data?.detail || 'Failed to advance phase');
        } finally {
            setSubmitting(false);
        }
    };

    const handleEdit = async () => {
        setSubmitting(true);
        try {
            await projectsAPI.update(id as string, {
                name: editForm.name.trim(),
                description: editForm.description.trim() || undefined,
                client_name: editForm.client_name.trim(),
                client_email: editForm.client_email.trim() || undefined,
                tags: editForm.tags ? editForm.tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
                status: editForm.status as any,
            });
            setSuccessMsg('Project updated!');
            setEditOpen(false);
            loadProject();
        } catch (err: any) {
            setErrorMsg(err.response?.data?.detail || 'Failed to update');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!confirm('Delete this project? This cannot be undone.')) return;
        try {
            await projectsAPI.delete(id as string);
            router.push('/projects');
        } catch {
            setErrorMsg('Failed to delete project');
        }
    };

    if (loading || !project) {
        return (
            <DashboardLayout currentPage="/projects">
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 12 }}>
                    <CircularProgress size={60} />
                </Box>
            </DashboardLayout>
        );
    }

    const statusCfg = STATUS_CONFIG[project.status] || STATUS_CONFIG.active;
    const currentPhaseIdx = PHASE_OPTIONS.findIndex((p) => p.value === project.current_phase);
    const isLastPhase = currentPhaseIdx >= PHASE_OPTIONS.length - 1;

    return (
        <DashboardLayout currentPage="/projects">
            <Container maxWidth="xl" disableGutters>
                {/* Back + Header */}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
                    <IconButton onClick={() => router.push('/projects')} sx={{ bgcolor: 'action.hover' }}>
                        <ArrowBack />
                    </IconButton>
                    <Box sx={{ flex: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                            <Typography variant="h4" fontWeight={800} sx={{ letterSpacing: '-0.02em' }}>
                                {project.name}
                            </Typography>
                            <Chip
                                label={statusCfg.label}
                                size="small"
                                sx={{ fontWeight: 700, color: statusCfg.color, bgcolor: statusCfg.bg }}
                            />
                        </Box>
                        <Typography variant="body2" color="text.secondary">
                            Client: {project.client_name}
                            {project.client_email && ` • ${project.client_email}`}
                        </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button
                            startIcon={<Edit />}
                            onClick={() => setEditOpen(true)}
                            sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
                        >
                            Edit
                        </Button>
                        <IconButton onClick={handleDelete} color="error" size="small">
                            <Delete />
                        </IconButton>
                    </Box>
                </Box>

                {/* Phase Pipeline — Hero Section */}
                <Paper
                    elevation={0}
                    sx={{
                        p: 4, mb: 4, borderRadius: 4,
                        border: '1px solid', borderColor: 'divider',
                        background: 'linear-gradient(135deg, #fafafe, #f5f3ff)',
                    }}
                >
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                        <Typography variant="h6" fontWeight={700}>
                            Phase Pipeline
                        </Typography>
                        <Box sx={{ display: 'flex', gap: 1.5 }}>
                            <Button
                                variant="outlined"
                                startIcon={<AddIcon />}
                                onClick={() => setUpdateOpen(true)}
                                sx={{
                                    borderRadius: 2, textTransform: 'none', fontWeight: 600,
                                    borderColor: '#8B5CF6', color: '#8B5CF6',
                                    '&:hover': { borderColor: '#7C3AED', bgcolor: '#8B5CF611' },
                                }}
                            >
                                Add Update
                            </Button>
                            {!isLastPhase && (
                                <Button
                                    variant="contained"
                                    endIcon={<NavigateNext />}
                                    onClick={() => setAdvanceOpen(true)}
                                    disableElevation
                                    sx={{
                                        borderRadius: 2, textTransform: 'none', fontWeight: 700,
                                        background: 'linear-gradient(45deg, #8B5CF6, #EC4899)',
                                        '&:hover': {
                                            background: 'linear-gradient(45deg, #7C3AED, #DB2777)',
                                            transform: 'translateY(-1px)',
                                        },
                                        transition: 'all 0.2s',
                                    }}
                                >
                                    Advance Phase
                                </Button>
                            )}
                        </Box>
                    </Box>

                    <PhaseTracker
                        currentPhase={project.current_phase}
                        phaseProgress={project.phase_progress}
                    />

                    {/* Phase progress bars */}
                    <Grid container spacing={2} sx={{ mt: 2 }}>
                        {PHASE_OPTIONS.map(({ value, label }) => {
                            const progress = project.phase_progress[value] ?? 0;
                            return (
                                <Grid size={{ xs: 12, sm: 2.4 }} key={value}>
                                    <Box>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                                            <Typography variant="caption" fontWeight={600}>{label}</Typography>
                                            <Typography variant="caption" fontWeight={700} color="text.secondary">{progress}%</Typography>
                                        </Box>
                                        <Box sx={{ height: 6, borderRadius: 3, bgcolor: '#E5E7EB', overflow: 'hidden' }}>
                                            <Box
                                                sx={{
                                                    height: '100%', borderRadius: 3,
                                                    width: `${progress}%`,
                                                    bgcolor: progress === 100 ? '#10B981' : '#8B5CF6',
                                                    transition: 'width 0.5s ease',
                                                }}
                                            />
                                        </Box>
                                    </Box>
                                </Grid>
                            );
                        })}
                    </Grid>
                </Paper>

                {/* Tabs: Timeline | Details | Meetings */}
                <Paper elevation={0} sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider', overflow: 'hidden', mb: 4 }}>
                    <Tabs
                        value={activeTab}
                        onChange={(_, v) => setActiveTab(v)}
                        sx={{ '& .MuiTab-root': { textTransform: 'none', fontWeight: 'bold', minHeight: 56 } }}
                    >
                        <Tab label="📝 Timeline" />
                        <Tab label="📄 Details" />
                        <Tab label={`🔗 Linked Meetings (${project.meeting_links?.length || 0})`} />
                    </Tabs>
                </Paper>

                {/* Tab Content */}
                {activeTab === 0 && (
                    <Paper elevation={0} sx={{ p: 4, borderRadius: 4, border: '1px solid', borderColor: 'divider' }}>
                        <ProjectTimeline updates={project.phase_updates || []} />
                    </Paper>
                )}

                {activeTab === 1 && (
                    <Paper elevation={0} sx={{ p: 4, borderRadius: 4, border: '1px solid', borderColor: 'divider' }}>
                        <Grid container spacing={3}>
                            <Grid size={{ xs: 12, md: 6 }}>
                                <Typography variant="subtitle2" fontWeight={700} color="text.secondary" gutterBottom>
                                    Description
                                </Typography>
                                <Typography variant="body1" sx={{ lineHeight: 1.7 }}>
                                    {project.description || 'No description provided.'}
                                </Typography>
                            </Grid>
                            <Grid size={{ xs: 12, md: 6 }}>
                                <Box sx={{ mb: 3 }}>
                                    <Typography variant="subtitle2" fontWeight={700} color="text.secondary" gutterBottom>
                                        Client
                                    </Typography>
                                    <Typography variant="body1">{project.client_name}</Typography>
                                    {project.client_email && (
                                        <Typography variant="body2" color="text.secondary">{project.client_email}</Typography>
                                    )}
                                </Box>
                                <Box sx={{ mb: 3 }}>
                                    <Typography variant="subtitle2" fontWeight={700} color="text.secondary" gutterBottom>
                                        Tags
                                    </Typography>
                                    <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                                        {(project.tags || []).length > 0 ? project.tags.map((tag) => (
                                            <Chip key={tag} label={tag} size="small" variant="outlined" sx={{ borderRadius: 1 }} />
                                        )) : (
                                            <Typography variant="body2" color="text.secondary">No tags</Typography>
                                        )}
                                    </Box>
                                </Box>
                                <Box sx={{ mb: 3 }}>
                                    <Typography variant="subtitle2" fontWeight={700} color="text.secondary" gutterBottom>
                                        Deadline
                                    </Typography>
                                    <Typography variant="body1">
                                        {project.deadline ? new Date(project.deadline).toLocaleDateString() : 'No deadline set'}
                                    </Typography>
                                </Box>
                                <Box>
                                    <Typography variant="subtitle2" fontWeight={700} color="text.secondary" gutterBottom>
                                        Created
                                    </Typography>
                                    <Typography variant="body1">
                                        {new Date(project.created_at).toLocaleString()}
                                    </Typography>
                                </Box>
                            </Grid>
                        </Grid>
                    </Paper>
                )}

                {activeTab === 2 && (
                    <Paper elevation={0} sx={{ p: 4, borderRadius: 4, border: '1px solid', borderColor: 'divider' }}>
                        {(project.meeting_links || []).length === 0 ? (
                            <Box sx={{ textAlign: 'center', py: 6 }}>
                                <Typography variant="h5" sx={{ mb: 1 }}>🔗</Typography>
                                <Typography color="text.secondary">
                                    No meetings linked yet. Link a meeting from the Meetings page.
                                </Typography>
                            </Box>
                        ) : (
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                {project.meeting_links.map((link) => (
                                    <Paper
                                        key={link.id}
                                        elevation={0}
                                        sx={{
                                            p: 2.5, borderRadius: 3,
                                            border: '1px solid', borderColor: 'divider',
                                        }}
                                    >
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <Box>
                                                <Typography variant="subtitle2" fontWeight={700}>
                                                    Meeting: {link.meeting_id.slice(0, 8)}...
                                                </Typography>
                                                {link.notes && (
                                                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                                                        {link.notes}
                                                    </Typography>
                                                )}
                                            </Box>
                                            <Typography variant="caption" color="text.disabled">
                                                {new Date(link.created_at).toLocaleDateString()}
                                            </Typography>
                                        </Box>
                                        {link.action_items?.length > 0 && (
                                            <Box sx={{ mt: 1.5 }}>
                                                <Typography variant="caption" fontWeight={700} color="text.secondary">
                                                    Action Items:
                                                </Typography>
                                                {link.action_items.map((item: any, i: number) => (
                                                    <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 1, ml: 1, mt: 0.5 }}>
                                                        <Box
                                                            sx={{
                                                                width: 16, height: 16, borderRadius: '50%',
                                                                border: '2px solid', borderColor: item.done ? '#10B981' : '#D1D5DB',
                                                                bgcolor: item.done ? '#10B981' : 'transparent',
                                                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                                fontSize: 10, color: 'white',
                                                            }}
                                                        >
                                                            {item.done && '✓'}
                                                        </Box>
                                                        <Typography
                                                            variant="body2"
                                                            sx={{
                                                                textDecoration: item.done ? 'line-through' : 'none',
                                                                color: item.done ? 'text.disabled' : 'text.primary',
                                                            }}
                                                        >
                                                            {item.task}
                                                        </Typography>
                                                    </Box>
                                                ))}
                                            </Box>
                                        )}
                                    </Paper>
                                ))}
                            </Box>
                        )}
                    </Paper>
                )}

                {/* ── Add Phase Update Dialog ──────────────────────────── */}
                <Dialog
                    open={updateOpen}
                    onClose={() => setUpdateOpen(false)}
                    maxWidth="sm"
                    fullWidth
                    PaperProps={{ sx: { borderRadius: 4 } }}
                >
                    <DialogTitle sx={{ fontWeight: 700 }}>📝 Add Phase Update</DialogTitle>
                    <DialogContent>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: 1 }}>
                            <FormControl fullWidth>
                                <InputLabel>Phase</InputLabel>
                                <Select
                                    label="Phase"
                                    value={updateForm.phase}
                                    onChange={(e) => setUpdateForm({ ...updateForm, phase: e.target.value as ProjectPhase })}
                                    sx={{ borderRadius: 2 }}
                                >
                                    {PHASE_OPTIONS.map((p) => (
                                        <MenuItem key={p.value} value={p.value}>{p.label}</MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                            <TextField
                                label="Title"
                                required
                                fullWidth
                                value={updateForm.title}
                                onChange={(e) => setUpdateForm({ ...updateForm, title: e.target.value })}
                                placeholder="e.g., Completed wireframes for dashboard"
                                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                            />
                            <TextField
                                label="Description"
                                fullWidth
                                multiline
                                rows={3}
                                value={updateForm.description}
                                onChange={(e) => setUpdateForm({ ...updateForm, description: e.target.value })}
                                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                            />
                            <Box>
                                <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                                    Progress: +{updateForm.progress_delta}%
                                </Typography>
                                <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    value={updateForm.progress_delta}
                                    onChange={(e) => setUpdateForm({ ...updateForm, progress_delta: Number(e.target.value) })}
                                    style={{ width: '100%', accentColor: '#8B5CF6' }}
                                />
                            </Box>
                        </Box>
                    </DialogContent>
                    <DialogActions sx={{ px: 3, pb: 3 }}>
                        <Button onClick={() => setUpdateOpen(false)} sx={{ borderRadius: 2, textTransform: 'none' }}>Cancel</Button>
                        <Button
                            variant="contained"
                            onClick={handleAddUpdate}
                            disabled={submitting}
                            disableElevation
                            sx={{
                                borderRadius: 2, textTransform: 'none', fontWeight: 700,
                                background: 'linear-gradient(45deg, #8B5CF6, #EC4899)', px: 4,
                            }}
                        >
                            {submitting ? <CircularProgress size={20} color="inherit" /> : 'Add Update'}
                        </Button>
                    </DialogActions>
                </Dialog>

                {/* ── Advance Phase Dialog ──────────────────────────── */}
                <Dialog
                    open={advanceOpen}
                    onClose={() => setAdvanceOpen(false)}
                    maxWidth="xs"
                    fullWidth
                    PaperProps={{ sx: { borderRadius: 4 } }}
                >
                    <DialogTitle sx={{ fontWeight: 700 }}>🚀 Advance Phase</DialogTitle>
                    <DialogContent>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                            Move from <strong>{project.current_phase}</strong> →{' '}
                            <strong>{PHASE_OPTIONS[currentPhaseIdx + 1]?.label || 'N/A'}</strong>
                        </Typography>
                        <TextField
                            label="Notes (optional)"
                            fullWidth
                            multiline
                            rows={2}
                            value={advanceNotes}
                            onChange={(e) => setAdvanceNotes(e.target.value)}
                            sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                        />
                    </DialogContent>
                    <DialogActions sx={{ px: 3, pb: 3 }}>
                        <Button onClick={() => setAdvanceOpen(false)} sx={{ borderRadius: 2, textTransform: 'none' }}>Cancel</Button>
                        <Button
                            variant="contained"
                            onClick={handleAdvancePhase}
                            disabled={submitting}
                            disableElevation
                            sx={{
                                borderRadius: 2, textTransform: 'none', fontWeight: 700,
                                background: 'linear-gradient(45deg, #8B5CF6, #EC4899)', px: 4,
                            }}
                        >
                            {submitting ? <CircularProgress size={20} color="inherit" /> : 'Advance'}
                        </Button>
                    </DialogActions>
                </Dialog>

                {/* ── Edit Project Dialog ──────────────────────────── */}
                <Dialog
                    open={editOpen}
                    onClose={() => setEditOpen(false)}
                    maxWidth="sm"
                    fullWidth
                    PaperProps={{ sx: { borderRadius: 4 } }}
                >
                    <DialogTitle sx={{ fontWeight: 700 }}>✏️ Edit Project</DialogTitle>
                    <DialogContent>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: 1 }}>
                            <TextField
                                label="Project Name" required fullWidth
                                value={editForm.name}
                                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                            />
                            <TextField
                                label="Description" fullWidth multiline rows={3}
                                value={editForm.description}
                                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                            />
                            <TextField
                                label="Client Name" required fullWidth
                                value={editForm.client_name}
                                onChange={(e) => setEditForm({ ...editForm, client_name: e.target.value })}
                                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                            />
                            <TextField
                                label="Client Email" fullWidth type="email"
                                value={editForm.client_email}
                                onChange={(e) => setEditForm({ ...editForm, client_email: e.target.value })}
                                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                            />
                            <TextField
                                label="Tags (comma separated)" fullWidth
                                value={editForm.tags}
                                onChange={(e) => setEditForm({ ...editForm, tags: e.target.value })}
                                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                            />
                            <FormControl fullWidth>
                                <InputLabel>Status</InputLabel>
                                <Select
                                    label="Status"
                                    value={editForm.status}
                                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                                    sx={{ borderRadius: 2 }}
                                >
                                    <MenuItem value="active">Active</MenuItem>
                                    <MenuItem value="on_hold">On Hold</MenuItem>
                                    <MenuItem value="completed">Completed</MenuItem>
                                    <MenuItem value="archived">Archived</MenuItem>
                                </Select>
                            </FormControl>
                        </Box>
                    </DialogContent>
                    <DialogActions sx={{ px: 3, pb: 3 }}>
                        <Button onClick={() => setEditOpen(false)} sx={{ borderRadius: 2, textTransform: 'none' }}>Cancel</Button>
                        <Button
                            variant="contained"
                            onClick={handleEdit}
                            disabled={submitting}
                            disableElevation
                            sx={{
                                borderRadius: 2, textTransform: 'none', fontWeight: 700,
                                background: 'linear-gradient(45deg, #8B5CF6, #EC4899)', px: 4,
                            }}
                        >
                            {submitting ? <CircularProgress size={20} color="inherit" /> : 'Save Changes'}
                        </Button>
                    </DialogActions>
                </Dialog>

                {/* Snackbars */}
                <Snackbar open={!!successMsg} autoHideDuration={4000} onClose={() => setSuccessMsg(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
                    <Alert severity="success" onClose={() => setSuccessMsg(null)} variant="filled" sx={{ borderRadius: 2 }}>{successMsg}</Alert>
                </Snackbar>
                <Snackbar open={!!errorMsg} autoHideDuration={6000} onClose={() => setErrorMsg(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
                    <Alert severity="error" onClose={() => setErrorMsg(null)} variant="filled" sx={{ borderRadius: 2 }}>{errorMsg}</Alert>
                </Snackbar>
            </Container>
        </DashboardLayout>
    );
}
