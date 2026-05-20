import { useState, FormEvent } from 'react';
import { useRouter } from 'next/router';
import { auth } from '@/services/api';

export default function Register() {
    const router = useRouter();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [email, setEmail] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            await auth.register({ username, password, email: email || undefined });
            const loginResponse = await auth.login({ username, password });
            localStorage.setItem('token', loginResponse.data.access_token);
            router.push('/dashboard');
        } catch (err: any) {
            setError(err.response?.data?.detail || 'Registration failed. Please try again.');
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#f6f5fa] font-sans overflow-hidden relative">
            {/* Background Decorative Neon Light Orbs */}
            <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full bg-violet-200/40 blur-[120px] pointer-events-none"></div>
            <div className="absolute bottom-[-10%] right-[-5%] w-[400px] h-[400px] rounded-full bg-fuchsia-200/30 blur-[100px] pointer-events-none"></div>

            {/* Left Side: Modern Light Hero Showcase */}
            <div className="hidden lg:flex lg:col-span-7 flex-col justify-between p-16 relative border-r border-gray-100 bg-gradient-to-br from-indigo-50/60 via-purple-50/40 to-white">
                {/* Grid Overlay */}
                <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808006_1px,transparent_1px),linear-gradient(to_bottom,#80808006_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none"></div>
                
                {/* Top Logo */}
                <div className="flex items-center gap-3 relative z-10">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 to-fuchsia-600 flex items-center justify-center shadow-lg shadow-violet-600/20">
                        <span className="text-xl">🤖</span>
                    </div>
                    <span className="text-2xl font-black tracking-tight text-gray-900">
                        MEET<span className="text-violet-600">BORG</span>
                    </span>
                </div>

                {/* Central Value Pitch */}
                <div className="my-auto max-w-xl relative z-10">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-600/5 border border-violet-600/10 text-violet-700 text-xs font-bold uppercase tracking-wider mb-6">
                        <span className="w-1.5 h-1.5 rounded-full bg-violet-500 animate-pulse"></span>
                        Meetborg AI v2.0 Control Center
                    </div>
                    <h1 className="text-5xl font-black tracking-tight text-gray-900 mb-6 leading-tight">
                        Your Autonomous <br />
                        <span className="bg-clip-text text-transparent bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600">
                            AI Meeting Companion
                        </span>
                    </h1>
                    <p className="text-gray-600 text-lg mb-10 leading-relaxed font-medium">
                        Never miss a detail again. Schedule Meetborg to autonomously join, record, transcribe, and extract actionable insights from all your meetings.
                    </p>

                    {/* Key Features Bullet List */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="flex items-start gap-4">
                            <div className="w-10 h-10 rounded-lg bg-white border border-gray-100 shadow-sm flex items-center justify-center text-lg flex-shrink-0 text-violet-600">
                                📅
                            </div>
                            <div>
                                <h4 className="text-gray-800 font-extrabold text-sm">Autopilot Attendance</h4>
                                <p className="text-gray-500 text-xs mt-1">Joins automatically 60s before your meeting starts.</p>
                            </div>
                        </div>
                        <div className="flex items-start gap-4">
                            <div className="w-10 h-10 rounded-lg bg-white border border-gray-100 shadow-sm flex items-center justify-center text-lg flex-shrink-0 text-violet-600">
                                🎙️
                            </div>
                            <div>
                                <h4 className="text-gray-800 font-extrabold text-sm">Full Audio Capture</h4>
                                <p className="text-gray-500 text-xs mt-1">Records high-quality calls directly via browser pipeline.</p>
                            </div>
                        </div>
                        <div className="flex items-start gap-4">
                            <div className="w-10 h-10 rounded-lg bg-white border border-gray-100 shadow-sm flex items-center justify-center text-lg flex-shrink-0 text-violet-600">
                                🧠
                            </div>
                            <div>
                                <h4 className="text-gray-800 font-extrabold text-sm">Gemini AI Summary</h4>
                                <p className="text-gray-500 text-xs mt-1">Produces beautiful summaries and direct action items.</p>
                            </div>
                        </div>
                        <div className="flex items-start gap-4">
                            <div className="w-10 h-10 rounded-lg bg-white border border-gray-100 shadow-sm flex items-center justify-center text-lg flex-shrink-0 text-violet-600">
                                📊
                            </div>
                            <div>
                                <h4 className="text-gray-800 font-extrabold text-sm">Phase Tracker</h4>
                                <p className="text-gray-500 text-xs mt-1">Directly syncs extracted milestones to project boards.</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer status card */}
                <div className="relative z-10 flex items-center justify-between p-4 rounded-xl bg-white border border-gray-100 shadow-sm max-w-sm">
                    <div className="flex items-center gap-3">
                        <div className="relative flex h-3 w-3">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                        </div>
                        <div>
                            <p className="text-gray-800 text-xs font-extrabold">Bot Worker Agent Active</p>
                            <p className="text-gray-500 text-[10px] font-medium">Listening on Local Engine</p>
                        </div>
                    </div>
                    <span className="text-[10px] text-violet-600 font-bold tracking-widest uppercase bg-violet-600/5 px-2.5 py-0.5 rounded-full border border-violet-600/10">
                        V2.0.0
                    </span>
                </div>
            </div>

            {/* Right Side: Ultra-Modern Pristine Light Register Form */}
            <div className="lg:col-span-5 flex items-center justify-center p-8 lg:p-16 relative z-10">
                <div className="max-w-md w-full bg-white/80 border border-white/60 backdrop-blur-md p-10 rounded-3xl shadow-xl shadow-gray-200/50 flex flex-col relative">
                    {/* Top form branding */}
                    <div className="text-center mb-8">
                        <div className="lg:hidden w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 to-fuchsia-600 flex items-center justify-center mx-auto mb-4 shadow-md shadow-violet-600/20">
                            <span className="text-xl">🤖</span>
                        </div>
                        <h2 className="text-3xl font-black text-gray-900 tracking-tight">
                            Create Account
                        </h2>
                        <p className="text-gray-500 text-sm mt-2 font-medium">
                            Set up your first admin credentials to unlock the app
                        </p>
                    </div>

                    {/* Error Alerts */}
                    {error && (
                        <div className="bg-red-50 border border-red-100 text-red-600 px-4 py-3 rounded-xl text-sm mb-6 flex items-center gap-2 font-medium">
                            <span>⚠️</span> {error}
                        </div>
                    )}

                    {/* Form Layout */}
                    <form className="space-y-5" onSubmit={handleSubmit}>
                        <div>
                            <label htmlFor="username" className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                                Username *
                            </label>
                            <input
                                id="username"
                                name="username"
                                type="text"
                                required
                                minLength={3}
                                maxLength={50}
                                className="w-full px-4 py-3 rounded-xl bg-gray-50/50 border border-gray-100 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:bg-white focus:border-transparent transition-all shadow-sm"
                                placeholder="Choose a username"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                            />
                        </div>

                        <div>
                            <label htmlFor="email" className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                                Email (Optional)
                            </label>
                            <input
                                id="email"
                                name="email"
                                type="email"
                                className="w-full px-4 py-3 rounded-xl bg-gray-50/50 border border-gray-100 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:bg-white focus:border-transparent transition-all shadow-sm"
                                placeholder="your@email.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                            />
                        </div>

                        <div>
                            <label htmlFor="password" className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                                Password *
                            </label>
                            <input
                                id="password"
                                name="password"
                                type="password"
                                required
                                minLength={8}
                                className="w-full px-4 py-3 rounded-xl bg-gray-50/50 border border-gray-100 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:bg-white focus:border-transparent transition-all shadow-sm"
                                placeholder="At least 8 characters"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-4 px-4 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white font-bold rounded-xl shadow-lg shadow-violet-600/10 focus:outline-none focus:ring-2 focus:ring-violet-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all transform active:scale-[0.98]"
                        >
                            {loading ? (
                                <span className="flex items-center justify-center gap-2">
                                    <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                    Creating Center Account...
                                </span>
                            ) : (
                                'Create Admin Account'
                            )}
                        </button>
                    </form>

                    {/* Form footer link */}
                    <div className="text-center mt-8">
                        <a
                            href="/login"
                            className="text-sm font-bold text-violet-600 hover:text-violet-500 transition-colors"
                        >
                            Already have an account? <span className="underline">Sign in</span>
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
}
