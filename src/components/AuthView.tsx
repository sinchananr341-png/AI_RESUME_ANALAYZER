import { useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, Lock, Mail, ShieldCheck, User, Building2 } from 'lucide-react';
import { apiRequest } from '../api';
import type { CandidateProfile, RecruiterProfile, UserAccount } from '../types';

interface AuthSuccessPayload {
  token: string;
  user: UserAccount;
  profile: CandidateProfile | RecruiterProfile | null;
}

interface AuthViewProps {
  onAuthSuccess: (payload: AuthSuccessPayload) => void;
}

export function AuthView({ onAuthSuccess }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [role, setRole] = useState<'candidate' | 'recruiter'>('candidate');
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const passwordChecks = [
    { label: 'At least 8 characters', valid: password.length >= 8 },
    { label: 'Uppercase & lowercase letters', valid: /[A-Z]/.test(password) && /[a-z]/.test(password) },
    { label: 'Includes a numeric digit', valid: /[0-9]/.test(password) },
  ];

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiRequest<AuthSuccessPayload>('/api/auth/login', null, {
          method: 'POST',
          body: JSON.stringify({ identifier, password }),
        });
        onAuthSuccess(res);
      } else {
        const res = await apiRequest<AuthSuccessPayload>('/api/auth/register', null, {
          method: 'POST',
          body: JSON.stringify({
            email,
            username,
            full_name: fullName,
            password,
            role,
            company_name: role === 'recruiter' ? companyName : undefined,
          }),
        });
        onAuthSuccess(res);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(demoRole: 'candidate' | 'recruiter') {
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<AuthSuccessPayload>('/api/auth/demo', null, {
        method: 'POST',
        body: JSON.stringify({ role: demoRole }),
      });
      onAuthSuccess(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start demo session.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 grid grid-cols-1 lg:grid-cols-12">
      {/* Left Editorial & Architectural Showcase */}
      <div className="lg:col-span-6 relative bg-slate-900 text-white flex flex-col justify-between p-8 lg:p-14 overflow-hidden">
        <img
          src="/src/assets/images/career_studio_workspace_1797345645401.jpg"
          alt="CareerAI minimalist architectural desk workspace"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/75 to-slate-900/60" />

        <div className="relative z-10">
          <div className="font-display text-2xl font-bold tracking-tight text-white">CareerAI</div>
          <p className="mt-1 text-sm text-slate-300">Your Resume. Your Skills. Your Future.</p>
        </div>

        <div className="relative z-10 my-12 max-w-xl">
          <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
            Transparent Resume Intelligence, Job Compatibility &amp; Career Prediction
          </h1>
          <p className="mt-4 text-base text-slate-300 leading-relaxed">
            Built for graduates, job seekers, and hiring teams. Extract structured resume fields without guesswork, score role fit using TF-IDF cosine similarity, and benchmark career trajectories with trained Decision Tree and Neural Network models.
          </p>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-slate-700/80">
            <div>
              <div className="font-mono text-2xl font-semibold tabular-nums text-white">TF-IDF</div>
              <div className="mt-1 text-xs text-slate-300">Cosine job role matching</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold tabular-nums text-white">ANN + DT</div>
              <div className="mt-1 text-xs text-slate-300">Dual ML career classifiers</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold tabular-nums text-white">4-Stage</div>
              <div className="mt-1 text-xs text-slate-300">Skill gap learning roadmap</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="w-4 h-4 text-slate-300 shrink-0" />
          <span>Candidate profiles remain private unless explicitly shared with recruiters.</span>
        </div>
      </div>

      {/* Right Authentication Workspace */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10 lg:p-14 bg-white">
        <div className="w-full max-w-md">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                {mode === 'login' ? 'Sign in to CareerAI' : 'Create your account'}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {mode === 'login'
                  ? 'Access your resume analyses, career matches, and roadmaps.'
                  : 'Register as a candidate or recruiter to begin.'}
              </p>
            </div>
          </div>

          <div className="mt-6 flex p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Account Type</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRole('candidate')}
                      className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border text-sm font-medium transition-colors ${
                        role === 'candidate'
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <User className="w-4 h-4" />
                      <span>Candidate</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole('recruiter')}
                      className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border text-sm font-medium transition-colors ${
                        role === 'recruiter'
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Building2 className="w-4 h-4" />
                      <span>Recruiter</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="fullName" className="block text-xs font-medium text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Sinchana N R"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="regEmail" className="block text-xs font-medium text-slate-700 mb-1">
                      Email Address
                    </label>
                    <input
                      id="regEmail"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                  </div>
                  <div>
                    <label htmlFor="regUsername" className="block text-xs font-medium text-slate-700 mb-1">
                      Username
                    </label>
                    <input
                      id="regUsername"
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="sinchana_nr"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                  </div>
                </div>

                {role === 'recruiter' && (
                  <div>
                    <label htmlFor="companyName" className="block text-xs font-medium text-slate-700 mb-1">
                      Company / Organization
                    </label>
                    <input
                      id="companyName"
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Meridian Software Systems"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                  </div>
                )}
              </>
            )}

            {mode === 'login' && (
              <div>
                <label htmlFor="identifier" className="block text-xs font-medium text-slate-700 mb-1">
                  Email or Username
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    id="identifier"
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@example.com or username"
                    className="w-full rounded-lg border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-slate-700 mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              {mode === 'register' && (
                <div className="mt-2.5 space-y-1">
                  {passwordChecks.map((chk) => (
                    <div key={chk.label} className="flex items-center gap-1.5 text-xs">
                      <CheckCircle2
                        className={`w-3.5 h-3.5 ${chk.valid ? 'text-emerald-600' : 'text-slate-300'}`}
                      />
                      <span className={chk.valid ? 'text-slate-700' : 'text-slate-400'}>{chk.label}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 transition-colors"
            >
              <span>{loading ? 'Processing...' : mode === 'login' ? 'Sign In' : 'Create Account'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-slate-200">
            <div className="text-xs font-medium text-slate-500 mb-3">
              Instant Demo Workspaces (Pre-seeded SQLite Profiles)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin('candidate')}
                className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                <User className="w-3.5 h-3.5 text-blue-600" />
                <span>Demo Candidate</span>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin('recruiter')}
                className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                <Building2 className="w-3.5 h-3.5 text-blue-600" />
                <span>Demo Recruiter</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
