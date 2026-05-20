/**
 * Projects API service
 * Handles all project-related API calls
 */
import apiClient from '@/services/api';

// ── Types ────────────────────────────────────────────────────────────────────

export type ProjectPhase = 'discovery' | 'design' | 'build' | 'review' | 'launch';
export type ProjectStatus = 'active' | 'on_hold' | 'completed' | 'archived';

export interface Project {
    id: string;
    name: string;
    description?: string;
    client_name: string;
    client_email?: string;
    current_phase: ProjectPhase;
    status: ProjectStatus;
    phase_progress: Record<ProjectPhase, number>;
    tags: string[];
    deadline?: string;
    priority: number;
    user_id: string;
    created_at: string;
    updated_at: string;
}

export interface PhaseUpdate {
    id: string;
    project_id: string;
    phase: ProjectPhase;
    title: string;
    description?: string;
    progress_delta: number;
    attachments: string[];
    created_by: string;
    created_at: string;
}

export interface MeetingLink {
    id: string;
    meeting_id: string;
    project_id: string;
    notes?: string;
    action_items: Array<{ task: string; assignee?: string; done: boolean }>;
    created_at: string;
}

export interface ProjectDetail extends Project {
    phase_updates: PhaseUpdate[];
    meeting_links: MeetingLink[];
}

export interface ProjectListResponse {
    projects: Project[];
    total: number;
    page: number;
    page_size: number;
}

export interface ProjectStats {
    total_projects: number;
    active_projects: number;
    completed_projects: number;
    phase_distribution: Record<string, number>;
}

// ── API Functions ────────────────────────────────────────────────────────────

export const projectsAPI = {
    list: async (params?: {
        skip?: number;
        limit?: number;
        status_filter?: ProjectStatus;
        phase_filter?: ProjectPhase;
        search?: string;
    }): Promise<ProjectListResponse> => {
        const { data } = await apiClient.get('/projects', { params });
        return data;
    },

    get: async (id: string): Promise<ProjectDetail> => {
        const { data } = await apiClient.get(`/projects/${id}`);
        return data;
    },

    create: async (project: {
        name: string;
        description?: string;
        client_name: string;
        client_email?: string;
        tags?: string[];
        deadline?: string;
        priority?: number;
    }): Promise<Project> => {
        const { data } = await apiClient.post('/projects', project);
        return data;
    },

    update: async (id: string, updates: Partial<{
        name: string;
        description: string;
        client_name: string;
        client_email: string;
        tags: string[];
        deadline: string;
        priority: number;
        status: ProjectStatus;
    }>): Promise<Project> => {
        const { data } = await apiClient.put(`/projects/${id}`, updates);
        return data;
    },

    delete: async (id: string): Promise<void> => {
        await apiClient.delete(`/projects/${id}`);
    },

    stats: async (): Promise<ProjectStats> => {
        const { data } = await apiClient.get('/projects/stats');
        return data;
    },

    // Phase management
    addPhaseUpdate: async (projectId: string, update: {
        phase: ProjectPhase;
        title: string;
        description?: string;
        progress_delta?: number;
        attachments?: string[];
    }): Promise<PhaseUpdate> => {
        const { data } = await apiClient.post(`/projects/${projectId}/phase-update`, update);
        return data;
    },

    advancePhase: async (projectId: string, notes?: string): Promise<Project> => {
        const { data } = await apiClient.put(`/projects/${projectId}/advance-phase`, { notes });
        return data;
    },

    getTimeline: async (projectId: string, phase?: ProjectPhase): Promise<PhaseUpdate[]> => {
        const { data } = await apiClient.get(`/projects/${projectId}/timeline`, {
            params: phase ? { phase } : {},
        });
        return data;
    },

    // Meeting linking
    linkMeeting: async (projectId: string, link: {
        meeting_id: string;
        notes?: string;
        action_items?: Array<{ task: string; assignee?: string; done: boolean }>;
    }): Promise<MeetingLink> => {
        const { data } = await apiClient.post(`/projects/${projectId}/link-meeting`, link);
        return data;
    },

    unlinkMeeting: async (projectId: string, linkId: string): Promise<void> => {
        await apiClient.delete(`/projects/${projectId}/link-meeting/${linkId}`);
    },
};
