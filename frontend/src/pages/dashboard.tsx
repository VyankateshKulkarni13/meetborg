import { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { projectsAPI, Project, ProjectStats } from '@/api/projects';
import PhaseTracker from '@/components/PhaseTracker';

export default function Dashboard() {
    const [stats, setStats] = useState<ProjectStats | null>(null);
    const [recentProjects, setRecentProjects] = useState<Project[]>([]);

    useEffect(() => {
        projectsAPI.stats().then(setStats).catch(() => {});
        projectsAPI.list({ limit: 5 }).then((r) => setRecentProjects(r.projects)).catch(() => {});
    }, []);

    const phaseColors: Record<string, string> = {
        discovery: '#8B5CF6',
        design: '#EC4899',
        build: '#F59E0B',
        review: '#10B981',
        launch: '#3B82F6',
    };

    return (
        <DashboardLayout currentPage="/dashboard">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2">
                {/* Stunning Welcome Hero Section */}
                <div className="bg-gradient-to-r from-[#4f46e5] via-[#7c3aed] to-[#c084fc] rounded-3xl p-8 sm:p-10 text-white mb-8 relative overflow-hidden shadow-xl shadow-purple-950/15">
                    {/* Decorative abstract layers */}
                    <div className="absolute top-[-50%] left-[-10%] w-[350px] h-[350px] rounded-full bg-white/10 blur-[40px] pointer-events-none"></div>
                    <div className="absolute bottom-[-30%] right-[-10%] w-[300px] h-[300px] rounded-full bg-fuchsia-400/20 blur-[50px] pointer-events-none"></div>
                    
                    <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div className="max-w-xl">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-white text-xs font-bold uppercase tracking-wider mb-4">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                                Meetborg Control Hub
                            </span>
                            <h2 className="text-4xl font-extrabold mb-3 tracking-tight">Welcome to MeetBorg</h2>
                            <p className="text-purple-100 text-base sm:text-lg leading-relaxed font-medium">
                                Your autonomous meeting copilot. Automate attendance, record calls, and synchronize milestones perfectly through all development phases.
                            </p>
                        </div>
                        <div className="flex-shrink-0 flex gap-3">
                            <a
                                href="/meetings"
                                className="px-5 py-3 bg-white text-violet-700 hover:bg-white/90 text-sm font-bold rounded-xl shadow-lg hover:shadow-xl transition-all hover:scale-[1.02]"
                            >
                                ➕ New Meeting
                            </a>
                            <a
                                href="/projects"
                                className="px-5 py-3 bg-white/10 hover:bg-white/15 text-white text-sm font-bold rounded-xl border border-white/20 transition-all"
                            >
                                Track Project
                            </a>
                        </div>
                    </div>
                </div>

                {/* Quick Premium Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                    {/* Card 1: Total Projects */}
                    <div className="bg-white rounded-3xl border border-gray-100 p-6 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-24 h-24 bg-violet-50/50 rounded-full blur-2xl group-hover:scale-150 transition-transform"></div>
                        <div className="flex items-center justify-between mb-4 relative z-10">
                            <div className="w-12 h-12 bg-violet-50 border border-violet-100 text-violet-600 rounded-2xl flex items-center justify-center shadow-sm">
                                <span className="text-xl">📋</span>
                            </div>
                            <span className="text-[10px] font-black tracking-wider text-gray-400 uppercase bg-gray-50 px-2.5 py-1 rounded-full border border-gray-100">Total</span>
                        </div>
                        <div className="relative z-10">
                            <p className="text-4xl font-black text-gray-900 mb-1">{stats?.total_projects ?? 0}</p>
                            <p className="text-sm text-gray-500 font-bold">Active Projects</p>
                        </div>
                    </div>

                    {/* Card 2: In Progress */}
                    <div className="bg-white rounded-3xl border border-gray-100 p-6 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-50/50 rounded-full blur-2xl group-hover:scale-150 transition-transform"></div>
                        <div className="flex items-center justify-between mb-4 relative z-10">
                            <div className="w-12 h-12 bg-emerald-50 border border-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center shadow-sm">
                                <span className="text-xl">⚡</span>
                            </div>
                            <span className="text-[10px] font-black tracking-wider text-gray-400 uppercase bg-gray-50 px-2.5 py-1 rounded-full border border-gray-100">Active</span>
                        </div>
                        <div className="relative z-10">
                            <p className="text-4xl font-black text-gray-900 mb-1">{stats?.active_projects ?? 0}</p>
                            <p className="text-sm text-gray-500 font-bold">In Progress</p>
                        </div>
                    </div>

                    {/* Card 3: Completed */}
                    <div className="bg-white rounded-3xl border border-gray-100 p-6 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-24 h-24 bg-blue-50/50 rounded-full blur-2xl group-hover:scale-150 transition-transform"></div>
                        <div className="flex items-center justify-between mb-4 relative z-10">
                            <div className="w-12 h-12 bg-blue-50 border border-blue-100 text-blue-600 rounded-2xl flex items-center justify-center shadow-sm">
                                <span className="text-xl">🏆</span>
                            </div>
                            <span className="text-[10px] font-black tracking-wider text-gray-400 uppercase bg-gray-50 px-2.5 py-1 rounded-full border border-gray-100">Done</span>
                        </div>
                        <div className="relative z-10">
                            <p className="text-4xl font-black text-gray-900 mb-1">{stats?.completed_projects ?? 0}</p>
                            <p className="text-sm text-gray-500 font-bold">Completed</p>
                        </div>
                    </div>

                    {/* Card 4: Phase Split */}
                    <div className="bg-white rounded-3xl border border-gray-100 p-6 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group col-span-1">
                        <div className="absolute top-0 right-0 w-24 h-24 bg-fuchsia-50/50 rounded-full blur-2xl group-hover:scale-150 transition-transform"></div>
                        <div className="flex items-center justify-between mb-3 relative z-10">
                            <div className="w-12 h-12 bg-fuchsia-50 border border-fuchsia-100 text-fuchsia-600 rounded-2xl flex items-center justify-center shadow-sm">
                                <span className="text-xl">📊</span>
                            </div>
                            <span className="text-[10px] font-black tracking-wider text-gray-400 uppercase bg-gray-50 px-2.5 py-1 rounded-full border border-gray-100">Phases</span>
                        </div>
                        <div className="relative z-10 flex flex-wrap gap-1.5 pt-1">
                            {stats?.phase_distribution && Object.entries(stats.phase_distribution).length > 0 ? (
                                Object.entries(stats.phase_distribution).map(([phase, count]) => (
                                    <span
                                        key={phase}
                                        className="text-[10px] font-black px-2.5 py-1 rounded-lg border transition-all hover:scale-105"
                                        style={{
                                            color: phaseColors[phase] || '#6B7280',
                                            backgroundColor: `${phaseColors[phase] || '#6B7280'}0d`,
                                            borderColor: `${phaseColors[phase] || '#6B7280'}20`,
                                        }}
                                    >
                                        {phase.charAt(0).toUpperCase() + phase.slice(1)}: {count as number}
                                    </span>
                                ))
                            ) : (
                                <span className="text-xs text-gray-400 font-medium italic">No phases active yet</span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Dashboard Bottom Section */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Left Panel: Recent Projects (lg: 8 cols) */}
                    <div className="lg:col-span-8 bg-white rounded-3xl border border-gray-100 p-8 shadow-sm">
                        <div className="flex justify-between items-center mb-6">
                            <div className="flex items-center gap-2">
                                <span className="text-xl">🚀</span>
                                <h3 className="text-lg font-black text-gray-900 tracking-tight">Recent Projects</h3>
                            </div>
                            <a href="/projects" className="text-xs font-bold text-violet-600 hover:text-violet-700 transition-colors uppercase tracking-wider">
                                View All Projects →
                            </a>
                        </div>

                        {recentProjects.length === 0 ? (
                            <div className="text-center py-10 border border-dashed border-gray-100 rounded-2xl bg-gray-50/50">
                                <div className="w-16 h-16 bg-gray-100/80 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <span className="text-3xl">📋</span>
                                </div>
                                <p className="text-gray-400 font-bold mb-4">No projects registered yet.</p>
                                <a
                                    href="/projects"
                                    className="inline-flex px-5 py-2.5 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold rounded-xl shadow-md hover:shadow-lg transition-all"
                                >
                                    Create New Project
                                </a>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {recentProjects.map((project) => (
                                    <a
                                        key={project.id}
                                        href={`/projects/${project.id}`}
                                        className="block p-5 rounded-2xl border border-gray-50 hover:border-violet-100 hover:shadow-lg transition-all bg-white relative group overflow-hidden"
                                    >
                                        <div className="absolute top-0 left-0 w-1 h-full bg-violet-500 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2.5 mb-1.5">
                                                    <h4 className="font-bold text-gray-900 tracking-tight group-hover:text-violet-600 transition-colors">{project.name}</h4>
                                                    <span
                                                        className="text-[10px] font-black px-2 py-0.5 rounded-md border uppercase tracking-wider"
                                                        style={{
                                                            color: phaseColors[project.current_phase],
                                                            backgroundColor: `${phaseColors[project.current_phase]}0d`,
                                                            borderColor: `${phaseColors[project.current_phase]}20`,
                                                        }}
                                                    >
                                                        {project.current_phase}
                                                    </span>
                                                </div>
                                                <p className="text-xs text-gray-500 font-bold">{project.client_name}</p>
                                            </div>
                                            <div className="w-48 flex-shrink-0">
                                                <PhaseTracker
                                                    currentPhase={project.current_phase}
                                                    phaseProgress={project.phase_progress}
                                                    compact
                                                />
                                            </div>
                                        </div>
                                    </a>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Right Panel: AI Quick Start / Guide (lg: 4 cols) */}
                    <div className="lg:col-span-4 bg-gradient-to-b from-white to-gray-50/50 rounded-3xl border border-gray-100 p-8 shadow-sm">
                        <div className="flex items-center gap-2 mb-6">
                            <span className="text-xl">📖</span>
                            <h3 className="text-lg font-black text-gray-900 tracking-tight">Quick Guide</h3>
                        </div>
                        <div className="space-y-6">
                            <div className="flex items-start gap-4">
                                <div className="w-8 h-8 rounded-xl bg-violet-50 border border-violet-100 text-violet-600 flex items-center justify-center font-black text-sm flex-shrink-0">1</div>
                                <div>
                                    <h4 className="font-bold text-sm text-gray-900 mb-0.5">Link Platform</h4>
                                    <p className="text-xs text-gray-500 leading-relaxed font-semibold">Configure your Zoom, Google Meet, or Teams account credentials.</p>
                                    <a href="/platforms" className="inline-block mt-2 text-xs font-bold text-violet-600 hover:text-violet-700">Setup Accounts →</a>
                                </div>
                            </div>
                            <div className="flex items-start gap-4">
                                <div className="w-8 h-8 rounded-xl bg-fuchsia-50 border border-fuchsia-100 text-fuchsia-600 flex items-center justify-center font-black text-sm flex-shrink-0">2</div>
                                <div>
                                    <h4 className="font-bold text-sm text-gray-900 mb-0.5">Register Project</h4>
                                    <p className="text-xs text-gray-500 leading-relaxed font-semibold">Group automated calls under development phases for analytics.</p>
                                    <a href="/projects" className="inline-block mt-2 text-xs font-bold text-violet-600 hover:text-violet-700">Add Project →</a>
                                </div>
                            </div>
                            <div className="flex items-start gap-4">
                                <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center font-black text-sm flex-shrink-0">3</div>
                                <div>
                                    <h4 className="font-bold text-sm text-gray-900 mb-0.5">Auto-Join Meetings</h4>
                                    <p className="text-xs text-gray-500 leading-relaxed font-semibold">Paste meeting URLs. Our AI bot handles joining and AI summaries.</p>
                                    <a href="/meetings" className="inline-block mt-2 text-xs font-bold text-violet-600 hover:text-violet-700">Open Schedule →</a>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
}
