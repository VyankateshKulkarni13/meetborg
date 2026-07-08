import { useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';

const API_BASE = '/api/v1';

export default function TestGemini() {
    const [meetingId, setMeetingId] = useState('');
    const [status, setStatus] = useState<'idle' | 'processing' | 'done' | 'error'>('idle');
    const [message, setMessage] = useState('');
    const [knowledgeData, setKnowledgeData] = useState<any>(null);

    const getHeaders = () => ({
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}`,
    });

    const triggerProcessing = async () => {
        if (!meetingId.trim()) return;
        setStatus('processing');
        setMessage('Triggering Gemini processing...');
        setKnowledgeData(null);

        try {
            const res = await fetch(`${API_BASE}/meetings/${meetingId}/process`, {
                method: 'POST',
                headers: getHeaders(),
            });
            const data = await res.json();

            if (!res.ok) {
                setStatus('error');
                setMessage(data.detail || 'Failed to trigger processing');
                return;
            }

            setMessage('Processing started! Polling for results...');

            // Poll every 5 seconds for up to 2 minutes
            let attempts = 0;
            const poll = setInterval(async () => {
                attempts++;
                try {
                    const kbRes = await fetch(`${API_BASE}/meetings/${meetingId}/knowledge`, {
                        headers: getHeaders(),
                    });
                    const kbData = await kbRes.json();

                    if (kbData.processing_status === 'completed') {
                        clearInterval(poll);
                        setStatus('done');
                        setMessage('✅ Processing complete!');
                        setKnowledgeData(kbData);
                    } else if (kbData.processing_status === 'failed') {
                        clearInterval(poll);
                        setStatus('error');
                        setMessage('❌ Processing failed. Check backend logs.');
                    } else {
                        setMessage(`⏳ Processing... (${attempts * 5}s elapsed)`);
                    }
                } catch {
                    // keep polling
                }

                if (attempts >= 24) {
                    clearInterval(poll);
                    setStatus('error');
                    setMessage('Timeout — processing took too long. Check backend logs.');
                }
            }, 5000);
        } catch (err: any) {
            setStatus('error');
            setMessage(err.message || 'Network error');
        }
    };

    const fetchKnowledge = async () => {
        if (!meetingId.trim()) return;
        setStatus('processing');
        setMessage('Fetching knowledge base...');

        try {
            const res = await fetch(`${API_BASE}/meetings/${meetingId}/knowledge`, {
                headers: getHeaders(),
            });
            const data = await res.json();

            if (!res.ok) {
                setStatus('error');
                setMessage(data.detail || 'Failed to fetch');
                return;
            }

            setStatus('done');
            setMessage(`Status: ${data.processing_status}`);
            setKnowledgeData(data);
        } catch (err: any) {
            setStatus('error');
            setMessage(err.message || 'Network error');
        }
    };

    return (
        <DashboardLayout currentPage="/test-gemini">
            <div className="max-w-4xl">
                <div className="bg-yellow-500/10 border border-yellow-500 rounded-lg p-4 mb-6">
                    <p className="text-yellow-400 text-sm font-medium">⚠️ Temporary Test Page — will be removed after verification</p>
                </div>

                <h2 className="text-2xl font-bold text-white mb-6">🧪 Gemini Processing Test</h2>

                {/* Input Section */}
                <div className="bg-gray-800 rounded-lg border border-gray-700 p-6 mb-6">
                    <label className="block text-sm font-medium text-gray-300 mb-2">Meeting ID</label>
                    <div className="flex gap-3">
                        <input
                            type="text"
                            value={meetingId}
                            onChange={(e) => setMeetingId(e.target.value)}
                            placeholder="e.g. cbb4ad95-22e5-4453-9572-4b7aba474812"
                            className="flex-1 px-4 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <button
                            onClick={triggerProcessing}
                            disabled={status === 'processing' || !meetingId.trim()}
                            className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-medium rounded-md transition"
                        >
                            {status === 'processing' ? '⏳ Processing...' : '🚀 Process'}
                        </button>
                        <button
                            onClick={fetchKnowledge}
                            disabled={status === 'processing' || !meetingId.trim()}
                            className="px-5 py-2 bg-gray-600 hover:bg-gray-500 disabled:bg-gray-700 disabled:cursor-not-allowed text-white font-medium rounded-md transition"
                        >
                            📥 Fetch
                        </button>
                    </div>

                    {message && (
                        <p className={`mt-3 text-sm ${status === 'error' ? 'text-red-400' : status === 'done' ? 'text-green-400' : 'text-yellow-400'}`}>
                            {message}
                        </p>
                    )}
                </div>

                {/* Results */}
                {knowledgeData && (
                    <div className="space-y-4">
                        {/* Summary */}
                        {knowledgeData.summary && (
                            <div className="bg-gray-800 rounded-lg border border-gray-700 p-6">
                                <h3 className="text-lg font-semibold text-white mb-3">📋 Summary</h3>
                                <p className="text-gray-300">{knowledgeData.summary.executive_summary}</p>
                                {knowledgeData.summary.key_points?.length > 0 && (
                                    <ul className="mt-3 space-y-1">
                                        {knowledgeData.summary.key_points.map((point: string, i: number) => (
                                            <li key={i} className="text-gray-400 text-sm">• {point}</li>
                                        ))}
                                    </ul>
                                )}
                                <div className="mt-3 flex gap-3">
                                    {knowledgeData.summary.meeting_type && (
                                        <span className="px-2 py-1 bg-blue-500/20 text-blue-400 text-xs rounded">{knowledgeData.summary.meeting_type}</span>
                                    )}
                                    {knowledgeData.summary.overall_sentiment && (
                                        <span className="px-2 py-1 bg-purple-500/20 text-purple-400 text-xs rounded">{knowledgeData.summary.overall_sentiment}</span>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Decisions */}
                        {knowledgeData.decisions?.length > 0 && (
                            <div className="bg-gray-800 rounded-lg border border-gray-700 p-6">
                                <h3 className="text-lg font-semibold text-white mb-3">✅ Decisions ({knowledgeData.decisions.length})</h3>
                                <div className="space-y-2">
                                    {knowledgeData.decisions.map((d: any, i: number) => (
                                        <div key={i} className="flex items-start gap-2">
                                            <span className="text-green-400 mt-0.5">•</span>
                                            <div>
                                                <p className="text-gray-300 text-sm">{d.decision_text}</p>
                                                {d.decided_by && <p className="text-gray-500 text-xs mt-1">by {d.decided_by}</p>}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Action Items */}
                        {knowledgeData.action_items?.length > 0 && (
                            <div className="bg-gray-800 rounded-lg border border-gray-700 p-6">
                                <h3 className="text-lg font-semibold text-white mb-3">📌 Action Items ({knowledgeData.action_items.length})</h3>
                                <div className="space-y-2">
                                    {knowledgeData.action_items.map((a: any, i: number) => (
                                        <div key={i} className="flex items-start gap-2">
                                            <span className="text-yellow-400 mt-0.5">→</span>
                                            <div>
                                                <p className="text-gray-300 text-sm">{a.task_description}</p>
                                                <div className="flex gap-2 mt-1">
                                                    {a.assignee && <span className="text-xs text-blue-400">@{a.assignee}</span>}
                                                    {a.deadline_mentioned && <span className="text-xs text-orange-400">{a.deadline_mentioned}</span>}
                                                    <span className={`text-xs ${a.priority === 'high' ? 'text-red-400' : 'text-gray-500'}`}>{a.priority}</span>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Topics */}
                        {knowledgeData.topics?.length > 0 && (
                            <div className="bg-gray-800 rounded-lg border border-gray-700 p-6">
                                <h3 className="text-lg font-semibold text-white mb-3">💬 Topics ({knowledgeData.topics.length})</h3>
                                <div className="space-y-3">
                                    {knowledgeData.topics.map((t: any, i: number) => (
                                        <div key={i}>
                                            <p className="text-white font-medium text-sm">{t.topic_name}</p>
                                            <p className="text-gray-400 text-sm mt-1">{t.summary}</p>
                                            {t.keywords?.length > 0 && (
                                                <div className="flex gap-1 mt-1">
                                                    {t.keywords.map((k: string, j: number) => (
                                                        <span key={j} className="px-2 py-0.5 bg-gray-700 text-gray-400 text-xs rounded">{k}</span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Requirements */}
                        {knowledgeData.requirements?.length > 0 && (
                            <div className="bg-gray-800 rounded-lg border border-gray-700 p-6">
                                <h3 className="text-lg font-semibold text-white mb-3">🔧 Requirements ({knowledgeData.requirements.length})</h3>
                                <div className="space-y-3">
                                    {knowledgeData.requirements.map((r: any, i: number) => (
                                        <div key={i}>
                                            <div className="flex items-center gap-2">
                                                <span className="px-2 py-0.5 bg-green-500/20 text-green-400 text-xs rounded">{r.requirement_type}</span>
                                                <p className="text-white font-medium text-sm">{r.title}</p>
                                            </div>
                                            <p className="text-gray-400 text-sm mt-1">{r.description}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Participants */}
                        {knowledgeData.participants?.length > 0 && (
                            <div className="bg-gray-800 rounded-lg border border-gray-700 p-6">
                                <h3 className="text-lg font-semibold text-white mb-3">👥 Participants ({knowledgeData.participants.length})</h3>
                                <div className="grid grid-cols-2 gap-3">
                                    {knowledgeData.participants.map((p: any, i: number) => (
                                        <div key={i} className="bg-gray-700 rounded p-3">
                                            <p className="text-white text-sm font-medium">{p.identified_name || p.speaker_label}</p>
                                            <p className="text-gray-400 text-xs mt-1">{Math.round(p.speaking_time_seconds)}s speaking • {p.segment_count} segments</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Transcript */}
                        {knowledgeData.transcript_segments?.length > 0 && (
                            <div className="bg-gray-800 rounded-lg border border-gray-700 p-6">
                                <h3 className="text-lg font-semibold text-white mb-3">📝 Transcript ({knowledgeData.transcript_segments.length} segments)</h3>
                                <div className="max-h-96 overflow-y-auto space-y-2">
                                    {knowledgeData.transcript_segments.map((s: any, i: number) => (
                                        <div key={i} className="flex gap-3">
                                            <span className="text-gray-500 text-xs w-16 flex-shrink-0 pt-0.5">
                                                {s.start_seconds ? `${Math.floor(s.start_seconds / 60)}:${String(Math.floor(s.start_seconds % 60)).padStart(2, '0')}` : '—'}
                                            </span>
                                            <span className="text-blue-400 text-xs w-24 flex-shrink-0 pt-0.5 truncate">{s.speaker_name || s.speaker_label}</span>
                                            <p className="text-gray-300 text-sm">{s.english_text}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Raw JSON */}
                        <details className="bg-gray-800 rounded-lg border border-gray-700 p-6">
                            <summary className="text-gray-400 text-sm cursor-pointer hover:text-white">Raw JSON Response</summary>
                            <pre className="mt-3 text-xs text-gray-500 overflow-x-auto max-h-96 overflow-y-auto">
                                {JSON.stringify(knowledgeData, null, 2)}
                            </pre>
                        </details>
                    </div>
                )}
            </div>
        </DashboardLayout>
    );
}
