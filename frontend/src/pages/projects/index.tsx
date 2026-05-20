/**
 * Projects List Page
 * Grid view of all projects with phase badges, filters, and create dialog
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
    Container, Typography, Button, Box, Paper, Grid, TextField,
    Dialog, DialogTitle, DialogContent, DialogActions,
    Tabs, Tab, Chip, Alert, Snackbar, CircularProgress,
    InputAdornment, Select, MenuItem, FormControl, InputLabel,
} from '@mui/material';
import { Add as AddIcon, Search as SearchIcon } from '@mui/icons-material';
import DashboardLayout from '@/components/DashboardLayout';
import ProjectCard from '@/components/ProjectCard';
import { projectsAPI, Project, ProjectPhase, ProjectStatus, ProjectStats } from '@/api/projects';
import { useRouter } from 'next/router';

const PHASE_TABS: { label: string; value: string }[] = [
    { label: 'All Projects', value: 'all' },
    { label: '🔍 Discovery', value: 'discovery' },
    { label: '🎨 Design', value: 'design' },
    { label: '🔨 Build', value: 'build' },
    { label: '🔎 Review', value: 'review' },
    { label: '🚀 Launch', value: 'launch' },
];

export default function ProjectsPage() {
    const router = useRouter();
    const [projects, setProjects] = useState<Project[]>([]);
    const [stats, setStats] = useState<ProjectStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [phaseFilter, setPhaseFilter] = useState('all');
    const [search, setSearch] = useState('');
    const [createOpen, setCreateOpen] = useState(false);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    // Create form state
    const [formData, setFormData] = useState({
        name: '',
        description: '',
        client_name: '',
        client_email: '',
        tags: '',
        deadline: '',
        priority: 0,
    });
    const [creating, setCreating] = useState(false);

    const loadProjects = useCallback(async () => {
        setLoading(true);
        try {
            const params: any = {};
            if (phaseFilter !== 'all') params.phase_filter = phaseFilter;
            if (search) params.search = search;
            const response = await projectsAPI.list(params);
            setProjects(response.projects);
        } catch {
            setErrorMsg('Failed to load projects');
        } finally {
            setLoading(false);
        }
    }, [phaseFilter, search]);

    const loadStats = useCallback(async () => {
        try {
            const s = await projectsAPI.stats();
            setStats(s);
        } catch {
            // silent fail for stats
        }
    }, []);

    useEffect(() => {
        loadProjects();
        loadStats();
    }, [loadProjects, loadStats]);

    const handleCreate = async () => {
        if (!formData.name.trim() || !formData.client_name.trim()) {
            setErrorMsg('Project name and client name are required');
            return;
        }
        setCreating(true);
        try {
            await projectsAPI.create({
                name: formData.name.trim(),
                description: formData.description.trim() || undefined,
                client_name: formData.client_name.trim(),
                client_email: formData.client_email.trim() || undefined,
                tags: formData.tags
                    ? formData.tags.split(',').map((t) => t.trim()).filter(Boolean)
                    : [],
                deadline: formData.deadline || undefined,
                priority: formData.priority,
            });
            setSuccessMsg('Project created successfully!');
            setCreateOpen(false);
            setFormData({ name: '', description: '', client_name: '', client_email: '', tags: '', deadline: '', priority: 0 });
            loadProjects();
            loadStats();
        } catch (err: any) {
            setErrorMsg(err.response?.data?.detail || 'Failed to create project');
        } finally {
            setCreating(false);
        }
    };

    const handleDelete = async (project: Project) => {
        if (!confirm(`Delete "${project.name}"? This cannot be undone.`)) return;
        try {
            await projectsAPI.delete(project.id);
            setSuccessMsg('Project deleted');
            loadProjects();
            loadStats();
        } catch {
            setErrorMsg('Failed to delete project');
        }
    };

    return (
        <DashboardLayout currentPage="/projects">
            <Container maxWidth="xl" disableGutters>
                {/* Header */}
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 4 }}>
                    <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
                            <Box
                                sx={{
                                    width: 48, height: 48, borderRadius: 3,
                                    background: 'linear-gradient(135deg, #8B5CF6 0%, #EC4899 100%)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    boxShadow: '0 8px 16px -4px rgba(139, 92, 246, 0.4)',
                                }}
                            >
                                <Typography variant="h4" component="span">📋</Typography>
                            </Box>
                            <Typography variant="h4" fontWeight={800} sx={{ letterSpacing: '-0.02em' }}>
                                Projects
                            </Typography>
                        </Box>
                        <Typography variant="body1" color="text.secondary" sx={{ ml: 8 }}>
                            Track your projects through 5 phases: Discovery → Design → Build → Review → Launch
                        </Typography>
                    </Box>
                    <Button
                        variant="contained"
                        startIcon={<AddIcon />}
                        onClick={() => setCreateOpen(true)}
                        size="large"
                        disableElevation
                        sx={{
                            borderRadius: 3, px: 4, py: 1.5,
                            textTransform: 'none', fontWeight: 'bold', fontSize: '1rem',
                            background: 'linear-gradient(45deg, #8B5CF6 30%, #EC4899 90%)',
                            boxShadow: '0 3px 5px 2px rgba(139, 92, 246, .3)',
                            '&:hover': {
                                background: 'linear-gradient(45deg, #7C3AED 30%, #DB2777 90%)',
                                transform: 'translateY(-2px)',
                                boxShadow: '0 6px 10px 4px rgba(139, 92, 246, .3)',
                            },
                            transition: 'all 0.3s ease',
                        }}
                    >
                        New Project
                    </Button>
                </Box>

                {/* Stats Cards */}
                {stats && (
                    <Grid container spacing={3} sx={{ mb: 4 }}>
                        <Grid size={{ xs: 12, md: 3 }}>
                            <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
                                <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>
                                    Total Projects
                                </Typography>
                                <Typography variant="h3" fontWeight={800} sx={{ mt: 1, color: '#8B5CF6' }}>
                                    {stats.total_projects}
                                </Typography>
                            </Paper>
                        </Grid>
                        <Grid size={{ xs: 12, md: 3 }}>
                            <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
                                <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>
                                    Active
                                </Typography>
                                <Typography variant="h3" fontWeight={800} sx={{ mt: 1, color: '#059669' }}>
                                    {stats.active_projects}
                                </Typography>
                            </Paper>
                        </Grid>
                        <Grid size={{ xs: 12, md: 3 }}>
                            <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
                                <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>
                                    Completed
                                </Typography>
                                <Typography variant="h3" fontWeight={800} sx={{ mt: 1, color: '#2563EB' }}>
                                    {stats.completed_projects}
                                </Typography>
                            </Paper>
                        </Grid>
                        <Grid size={{ xs: 12, md: 3 }}>
                            <Paper
                                elevation={0}
                                sx={{
                                    p: 3, borderRadius: 3, border: '1px solid', borderColor: 'divider',
                                    background: 'linear-gradient(135deg, #8B5CF622, #EC489922)',
                                }}
                            >
                                <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>
                                    Phase Distribution
                                </Typography>
                                <Box sx={{ display: 'flex', gap: 0.75, mt: 1.5, flexWrap: 'wrap' }}>
                                    {Object.entries(stats.phase_distribution).map(([phase, count]) => (
                                        <Chip
                                            key={phase}
                                            label={`${phase.charAt(0).toUpperCase() + phase.slice(1)}: ${count}`}
                                            size="small"
                                            sx={{ fontWeight: 600, fontSize: '0.7rem' }}
                                        />
                                    ))}
                                </Box>
                            </Paper>
                        </Grid>
                    </Grid>
                )}

                {/* Search + Filter */}
                <Box sx={{ display: 'flex', gap: 2, mb: 3 }}>
                    <TextField
                        placeholder="Search projects or clients..."
                        size="small"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        sx={{ flex: 1, maxWidth: 400 }}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon sx={{ color: 'text.disabled' }} />
                                </InputAdornment>
                            ),
                            sx: { borderRadius: 2 },
                        }}
                    />
                </Box>

                {/* Phase Tabs */}
                <Paper elevation={0} sx={{ mb: 4, borderRadius: 3, border: '1px solid', borderColor: 'divider', overflow: 'hidden' }}>
                    <Tabs
                        value={phaseFilter}
                        onChange={(_, v) => setPhaseFilter(v)}
                        variant="scrollable"
                        scrollButtons="auto"
                        sx={{
                            '& .MuiTab-root': {
                                textTransform: 'none', fontWeight: 'bold', minHeight: 56, fontSize: '0.9rem',
                            },
                        }}
                    >
                        {PHASE_TABS.map((tab) => (
                            <Tab key={tab.value} label={tab.label} value={tab.value} />
                        ))}
                    </Tabs>
                </Paper>

                {/* Project Grid */}
                {loading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 12 }}>
                        <CircularProgress size={60} thickness={4} />
                    </Box>
                ) : projects.length === 0 ? (
                    <Paper
                        elevation={0}
                        sx={{
                            textAlign: 'center', py: 10, borderRadius: 4,
                            border: '2px dashed', borderColor: 'divider',
                        }}
                    >
                        <Typography variant="h2" sx={{ mb: 2 }}>📋</Typography>
                        <Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>
                            No projects yet
                        </Typography>
                        <Typography color="text.secondary" sx={{ mb: 3 }}>
                            Create your first project to start tracking through 5 phases
                        </Typography>
                        <Button
                            variant="contained"
                            startIcon={<AddIcon />}
                            onClick={() => setCreateOpen(true)}
                            sx={{
                                borderRadius: 3, textTransform: 'none', fontWeight: 'bold',
                                background: 'linear-gradient(45deg, #8B5CF6, #EC4899)',
                            }}
                        >
                            Create First Project
                        </Button>
                    </Paper>
                ) : (
                    <Grid container spacing={3}>
                        {projects.map((project) => (
                            <Grid size={{ xs: 12, sm: 6, lg: 4 }} key={project.id}>
                                <ProjectCard
                                    project={project}
                                    onClick={(p) => router.push(`/projects/${p.id}`)}
                                    onEdit={(p) => router.push(`/projects/${p.id}`)}
                                    onDelete={handleDelete}
                                />
                            </Grid>
                        ))}
                    </Grid>
                )}

                {/* ── Create Project Dialog ─────────────────────────────────── */}
                <Dialog
                    open={createOpen}
                    onClose={() => setCreateOpen(false)}
                    maxWidth="sm"
                    fullWidth
                    PaperProps={{ sx: { borderRadius: 4 } }}
                >
                    <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>
                        🚀 New Project
                    </DialogTitle>
                    <DialogContent>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: 1 }}>
                            <TextField
                                label="Project Name"
                                required
                                fullWidth
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                            />
                            <TextField
                                label="Description"
                                fullWidth
                                multiline
                                rows={3}
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                            />
                            <TextField
                                label="Client Name"
                                required
                                fullWidth
                                value={formData.client_name}
                                onChange={(e) => setFormData({ ...formData, client_name: e.target.value })}
                                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                            />
                            <TextField
                                label="Client Email"
                                fullWidth
                                type="email"
                                value={formData.client_email}
                                onChange={(e) => setFormData({ ...formData, client_email: e.target.value })}
                                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                            />
                            <TextField
                                label="Tags (comma separated)"
                                fullWidth
                                placeholder="web, mobile, ai"
                                value={formData.tags}
                                onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                            />
                            <Box sx={{ display: 'flex', gap: 2 }}>
                                <TextField
                                    label="Deadline"
                                    type="date"
                                    fullWidth
                                    value={formData.deadline}
                                    onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                                    InputLabelProps={{ shrink: true }}
                                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                                />
                                <FormControl fullWidth>
                                    <InputLabel>Priority</InputLabel>
                                    <Select
                                        label="Priority"
                                        value={formData.priority}
                                        onChange={(e) => setFormData({ ...formData, priority: Number(e.target.value) })}
                                        sx={{ borderRadius: 2 }}
                                    >
                                        <MenuItem value={0}>Normal</MenuItem>
                                        <MenuItem value={1}>🟡 High</MenuItem>
                                        <MenuItem value={2}>🔴 Urgent</MenuItem>
                                    </Select>
                                </FormControl>
                            </Box>
                        </Box>
                    </DialogContent>
                    <DialogActions sx={{ px: 3, pb: 3 }}>
                        <Button
                            onClick={() => setCreateOpen(false)}
                            sx={{ borderRadius: 2, textTransform: 'none' }}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="contained"
                            onClick={handleCreate}
                            disabled={creating}
                            disableElevation
                            sx={{
                                borderRadius: 2, textTransform: 'none', fontWeight: 700,
                                background: 'linear-gradient(45deg, #8B5CF6, #EC4899)',
                                px: 4,
                            }}
                        >
                            {creating ? <CircularProgress size={20} color="inherit" /> : 'Create Project'}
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
