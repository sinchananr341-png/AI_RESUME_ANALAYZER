import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Upload,
  FileSearch,
  Briefcase,
  Compass,
  GitCompare,
  GraduationCap,
  History,
  UserCircle,
  LogOut,
  Menu,
  X,
  Users,
  CheckSquare,
  MessageSquare,
} from 'lucide-react';
import {
  apiRequest,
  downloadMockInterviewPdf,
  downloadPdfReport,
} from './api';
import { AuthView } from './components/AuthView';
import {
  DashboardView,
  UploadResumeView,
  ResumeAnalysisView,
  JobMatchingView,
} from './components/CandidateModules';
import { MockInterviewView } from './components/MockInterviewView';
import {
  CareerRecommendationsView,
  SkillGapView,
  LearningRoadmapView,
  AnalysisHistoryView,
  ProfileView,
} from './components/CareerModules';
import { RecruiterWorkspace } from './components/RecruiterWorkspace';
import type {
  CandidateProfile,
  DashboardResponse,
  JobDescription,
  JobMatchComparison,
  LearningRoadmapRecord,
  MockInterviewDifficulty,
  MockInterviewSession,
  ModelEvaluationMetrics,
  RecruiterProfile,
  ResumeRecord,
  SharedCandidateMatch,
  ShortlistedCandidateRow,
  UserAccount,
} from './types';

export default function App() {
  // Token held strictly in React state memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [profile, setProfile] = useState<CandidateProfile | RecruiterProfile | null>(null);
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Candidate state
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState<number | null>(null);
  const [jobs, setJobs] = useState<JobDescription[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  const [selectedMatch, setSelectedMatch] = useState<JobMatchComparison | null>(null);
  const [allComparisons, setAllComparisons] = useState<JobMatchComparison[]>([]);
  const [evaluation, setEvaluation] = useState<ModelEvaluationMetrics | null>(null);
  const [roadmaps, setRoadmaps] = useState<LearningRoadmapRecord[]>([]);
  const [mockSessions, setMockSessions] = useState<MockInterviewSession[]>([]);

  // Recruiter state
  const [recruiterJobId, setRecruiterJobId] = useState<number>(1);
  const [skillFilter, setSkillFilter] = useState<string>('');
  const [sharedCandidates, setSharedCandidates] = useState<SharedCandidateMatch[]>([]);
  const [shortlist, setShortlist] = useState<ShortlistedCandidateRow[]>([]);

  // UI operation states
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [matchLoading, setMatchLoading] = useState(false);
  const [retraining, setRetraining] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);

  const selectedResume = useMemo(
    () => resumes.find((r) => r.id === selectedResumeId) ?? resumes[0] ?? null,
    [resumes, selectedResumeId]
  );

  const runJobMatch = useCallback(
    async (authToken: string, resumeId: number, jobId?: number) => {
      setMatchLoading(true);
      try {
        const res = await apiRequest<{
          selectedMatch: JobMatchComparison;
          allRoleComparisons: JobMatchComparison[];
        }>('/api/match', authToken, {
          method: 'POST',
          body: JSON.stringify({ resumeId, jobId }),
        });
        setSelectedMatch(res.selectedMatch);
        setAllComparisons(res.allRoleComparisons);
        if (res.selectedMatch) setSelectedJobId(res.selectedMatch.jobId);
      } catch (err) {
        setToastError(err instanceof Error ? err.message : 'Unable to compute job match.');
      } finally {
        setMatchLoading(false);
      }
    },
    []
  );

  const loadWorkspaceData = useCallback(
    async (authToken: string, currentUser: UserAccount) => {
      try {
        const [jobsRes] = await Promise.all([
          apiRequest<{ jobs: JobDescription[] }>('/api/jobs', authToken),
        ]);
        setJobs(jobsRes.jobs);

        if (currentUser.role === 'recruiter') {
          const defaultJobId = jobsRes.jobs[0]?.id ?? 1;
          setRecruiterJobId(defaultJobId);
          const [candRes, slRes] = await Promise.all([
            apiRequest<{ candidates: SharedCandidateMatch[] }>(
              `/api/recruiter/candidates?jobId=${defaultJobId}`,
              authToken
            ),
            apiRequest<{ shortlist: ShortlistedCandidateRow[] }>('/api/recruiter/shortlist', authToken),
          ]);
          setSharedCandidates(candRes.candidates);
          setShortlist(slRes.shortlist);
        } else {
          const [dashRes, resumesRes, metricsRes, roadmapRes, mockRes] = await Promise.all([
            apiRequest<DashboardResponse>('/api/dashboard', authToken),
            apiRequest<{ resumes: ResumeRecord[] }>('/api/resumes', authToken),
            apiRequest<{ evaluation: ModelEvaluationMetrics }>('/api/career/model-metrics', authToken),
            apiRequest<{ roadmaps: LearningRoadmapRecord[] }>('/api/roadmap', authToken),
            apiRequest<{ sessions: MockInterviewSession[] }>('/api/mock-interview', authToken),
          ]);
          setDashboard(dashRes);
          setResumes(resumesRes.resumes);
          setEvaluation(metricsRes.evaluation);
          setRoadmaps(roadmapRes.roadmaps);
          setMockSessions(mockRes.sessions);

          const latest = resumesRes.resumes[0];
          if (latest) {
            setSelectedResumeId(latest.id);
            await runJobMatch(authToken, latest.id, jobsRes.jobs[0]?.id);
          }
        }
      } catch (err) {
        setToastError(err instanceof Error ? err.message : 'Failed to load workspace.');
      }
    },
    [runJobMatch]
  );

  useEffect(() => {
    if (!token || !user || user.role !== 'recruiter') return;
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ jobId: String(recruiterJobId) });
        if (skillFilter.trim()) params.set('skill', skillFilter.trim());
        const res = await apiRequest<{ candidates: SharedCandidateMatch[] }>(
          `/api/recruiter/candidates?${params.toString()}`,
          token
        );
        setSharedCandidates(res.candidates);
      } catch {
        // silent filter error
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [token, user, recruiterJobId, skillFilter]);

  function handleAuthSuccess(payload: {
    token: string;
    user: UserAccount;
    profile: CandidateProfile | RecruiterProfile | null;
  }) {
    setToken(payload.token);
    setUser(payload.user);
    setProfile(payload.profile);
    setActiveTab(payload.user.role === 'recruiter' ? 'recruiter-overview' : 'dashboard');
    loadWorkspaceData(payload.token, payload.user);
  }

  function handleLogout() {
    setToken(null);
    setUser(null);
    setProfile(null);
    setDashboard(null);
    setResumes([]);
    setSelectedResumeId(null);
    setSelectedMatch(null);
    setAllComparisons([]);
    setRoadmaps([]);
    setMockSessions([]);
    setSharedCandidates([]);
    setShortlist([]);
    setToastError(null);
  }

  async function handleUploadResume(file: File) {
    if (!token || !user) return;
    setUploadError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('resume', file);
      const res = await apiRequest<{ resume: ResumeRecord }>('/api/resumes/upload', token, {
        method: 'POST',
        body: formData,
      });
      await loadWorkspaceData(token, user);
      setSelectedResumeId(res.resume.id);
      await runJobMatch(token, res.resume.id, jobs[0]?.id);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to process PDF resume.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteResume(resumeId: number) {
    if (!token || !user) return;
    try {
      await apiRequest(`/api/resumes/${resumeId}`, token, { method: 'DELETE' });
      await loadWorkspaceData(token, user);
    } catch (err) {
      setToastError(err instanceof Error ? err.message : 'Unable to delete resume.');
    }
  }

  async function handleReanalyzeResume(resumeId: number) {
    if (!token || !user) return;
    try {
      await apiRequest(`/api/resumes/${resumeId}/analyze`, token, { method: 'POST' });
      await loadWorkspaceData(token, user);
      setSelectedResumeId(resumeId);
    } catch (err) {
      setToastError(err instanceof Error ? err.message : 'Unable to re-analyze resume.');
    }
  }

  async function handleRetrainModels() {
    if (!token) return;
    setRetraining(true);
    try {
      const res = await apiRequest<{ evaluation: ModelEvaluationMetrics }>('/api/career/retrain', token, {
        method: 'POST',
      });
      setEvaluation(res.evaluation);
      if (selectedResume) {
        await handleReanalyzeResume(selectedResume.id);
      }
    } catch (err) {
      setToastError(err instanceof Error ? err.message : 'Retraining failed.');
    } finally {
      setRetraining(false);
    }
  }

  async function handleGenerateRoadmap(targetRole: string) {
    if (!token) return;
    try {
      const res = await apiRequest<{ roadmap: LearningRoadmapRecord }>('/api/roadmap/generate', token, {
        method: 'POST',
        body: JSON.stringify({
          resumeId: selectedResume?.id ?? null,
          targetRole,
        }),
      });
      setRoadmaps((prev) => {
        const filtered = prev.filter((r) => r.id !== res.roadmap.id);
        return [res.roadmap, ...filtered];
      });
      setActiveTab('roadmap');
    } catch (err) {
      setToastError(err instanceof Error ? err.message : 'Unable to generate roadmap.');
    }
  }

  async function handleToggleMilestone(roadmapId: number, milestoneId: string) {
    if (!token) return;
    try {
      const res = await apiRequest<{ id: number; completed_milestones: string[] }>(
        `/api/roadmap/${roadmapId}/milestone`,
        token,
        {
          method: 'PATCH',
          body: JSON.stringify({ milestoneId }),
        }
      );
      setRoadmaps((prev) =>
        prev.map((rm) =>
          rm.id === roadmapId ? { ...rm, completed_milestones: res.completed_milestones } : rm
        )
      );
    } catch (err) {
      setToastError(err instanceof Error ? err.message : 'Unable to update milestone.');
    }
  }

  async function handleSaveProfile(payload: Record<string, unknown>) {
    if (!token) return;
    const res = await apiRequest<{
      user: UserAccount;
      profile: CandidateProfile | RecruiterProfile | null;
    }>('/api/profile', token, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    setUser(res.user);
    setProfile(res.profile);
  }

  async function handleDownloadReport(resumeId: number, filename: string) {
    if (!token) return;
    try {
      await downloadPdfReport(resumeId, filename, token);
    } catch (err) {
      setToastError(err instanceof Error ? err.message : 'PDF download failed.');
    }
  }

  async function handleUploadJobDescription(formData: FormData): Promise<JobDescription | null> {
    if (!token) return null;
    const res = await apiRequest<{ job: JobDescription; jobs: JobDescription[] }>('/api/jobs/upload', token, {
      method: 'POST',
      body: formData,
    });
    setJobs(res.jobs);
    if (res.job) setSelectedJobId(res.job.id);
    return res.job ?? null;
  }

  async function handleDeleteCustomJob(jobId: number) {
    if (!token) return;
    try {
      const res = await apiRequest<{ jobs: JobDescription[] }>(`/api/jobs/${jobId}`, token, {
        method: 'DELETE',
      });
      setJobs(res.jobs);
      const nextJobId = res.jobs[0]?.id ?? null;
      setSelectedJobId(nextJobId);
      if (selectedResume && nextJobId) {
        await runJobMatch(token, selectedResume.id, nextJobId);
      }
    } catch (err) {
      setToastError(err instanceof Error ? err.message : 'Unable to delete custom job description.');
    }
  }

  async function handleStartMockSession(
    resumeId: number,
    jobId: number,
    focusMode: string,
    difficulty: MockInterviewDifficulty
  ): Promise<MockInterviewSession | null> {
    if (!token) return null;
    const res = await apiRequest<{ session: MockInterviewSession }>('/api/mock-interview/start', token, {
      method: 'POST',
      body: JSON.stringify({ resumeId, jobId, focusMode, difficulty }),
    });
    setMockSessions((prev) => [res.session, ...prev]);
    return res.session;
  }

  async function handleDownloadMockQaPdf(sessionId: number, jobTitle: string, difficulty: string) {
    if (!token) return;
    try {
      await downloadMockInterviewPdf(sessionId, jobTitle, difficulty, token);
    } catch (err) {
      setToastError(err instanceof Error ? err.message : 'Unable to download Q&A PDF.');
    }
  }

  async function handleSubmitMockAnswer(
    sessionId: number,
    questionIndex: number,
    answerText: string
  ): Promise<MockInterviewSession | null> {
    if (!token) return null;
    const res = await apiRequest<{ session: MockInterviewSession }>(
      `/api/mock-interview/${sessionId}/answer`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({ questionIndex, answerText }),
      }
    );
    setMockSessions((prev) => prev.map((s) => (s.id === sessionId ? res.session : s)));
    return res.session;
  }

  async function handleDeleteMockSession(sessionId: number) {
    if (!token) return;
    try {
      await apiRequest(`/api/mock-interview/${sessionId}`, token, { method: 'DELETE' });
      setMockSessions((prev) => prev.filter((s) => s.id !== sessionId));
    } catch (err) {
      setToastError(err instanceof Error ? err.message : 'Unable to delete interview session.');
    }
  }

  // Recruiter handlers
  async function handleCreateJob(payload: {
    title: string;
    company: string;
    category: string;
    experience_level: string;
    description: string;
    required_technical_skills: string;
    required_soft_skills: string;
  }) {
    if (!token) return;
    const res = await apiRequest<{ jobs: JobDescription[] }>('/api/jobs', token, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setJobs(res.jobs);
  }

  async function handleDeleteJob(jobId: number) {
    if (!token) return;
    const res = await apiRequest<{ jobs: JobDescription[] }>(`/api/jobs/${jobId}`, token, {
      method: 'DELETE',
    });
    setJobs(res.jobs);
  }

  async function handleShortlistCandidate(cand: SharedCandidateMatch, jobId: number) {
    if (!token) return;
    await apiRequest('/api/recruiter/shortlist', token, {
      method: 'POST',
      body: JSON.stringify({
        candidateUserId: cand.user_id,
        resumeId: cand.resume_id,
        jobId,
        matchScore: cand.match?.compatibilityPct ?? 0,
        status: 'shortlisted',
      }),
    });
    const slRes = await apiRequest<{ shortlist: ShortlistedCandidateRow[] }>('/api/recruiter/shortlist', token);
    setShortlist(slRes.shortlist);
  }

  async function handleUpdateShortlist(id: number, status: 'shortlisted' | 'reviewed' | 'interview', notes?: string) {
    if (!token) return;
    await apiRequest(`/api/recruiter/shortlist/${id}`, token, {
      method: 'PATCH',
      body: JSON.stringify({ status, notes }),
    });
    const slRes = await apiRequest<{ shortlist: ShortlistedCandidateRow[] }>('/api/recruiter/shortlist', token);
    setShortlist(slRes.shortlist);
  }

  async function handleRemoveShortlist(id: number) {
    if (!token) return;
    await apiRequest(`/api/recruiter/shortlist/${id}`, token, { method: 'DELETE' });
    setShortlist((prev) => prev.filter((item) => item.id !== id));
  }

  if (!token || !user) {
    return <AuthView onAuthSuccess={handleAuthSuccess} />;
  }

  const candidateNav = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'upload', label: 'Upload Resume', icon: Upload },
    { id: 'analysis', label: 'Resume Analysis', icon: FileSearch },
    { id: 'matching', label: 'Job Matching', icon: Briefcase },
    { id: 'interview', label: 'Mock Interview', icon: MessageSquare },
    { id: 'career', label: 'Career Recommendations', icon: Compass },
    { id: 'skillgap', label: 'Skill Gap Analysis', icon: GitCompare },
    { id: 'roadmap', label: 'Learning Roadmap', icon: GraduationCap },
    { id: 'history', label: 'Analysis History', icon: History },
    { id: 'profile', label: 'Profile', icon: UserCircle },
  ];

  const recruiterNav = [
    { id: 'recruiter-overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'recruiter-candidates', label: 'Candidate Matcher', icon: Users },
    { id: 'recruiter-jobs', label: 'Job Descriptions', icon: Briefcase },
    { id: 'recruiter-shortlist', label: 'Shortlisted Candidates', icon: CheckSquare },
    { id: 'profile', label: 'Profile', icon: UserCircle },
  ];

  const navItems = user.role === 'recruiter' ? recruiterNav : candidateNav;
  const activeTitle = navItems.find((n) => n.id === activeTab)?.label ?? 'Dashboard';

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar (Dark Navy) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-slate-900 text-slate-200 border-r border-slate-800 shrink-0">
        <div className="px-6 py-5 border-b border-slate-800">
          <div className="font-display text-lg font-bold text-white tracking-tight">CareerAI</div>
          <div className="text-xs text-slate-400 mt-0.5">Your Resume. Your Skills. Your Future.</div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Primary Sidebar">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 bg-slate-900 text-slate-200 flex flex-col h-full">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="font-display text-lg font-bold text-white">CareerAI</div>
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-md text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      active ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-800">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-800"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract (Breadcrumb — Context — Primary Action) */}
        <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-8 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-md text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-500 truncate">
              <span className="font-medium text-slate-900">CareerAI</span>
              <span className="mx-2 text-slate-300">/</span>
              <span>{activeTitle}</span>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-3 text-xs text-slate-500 whitespace-nowrap">
            <span>{user.full_name}</span>
            <span aria-hidden="true">·</span>
            <span>{user.role === 'recruiter' ? 'Recruiter Account' : 'Candidate Account'}</span>
          </div>

          <div className="shrink-0">
            {user.role === 'candidate' ? (
              <button
                type="button"
                onClick={() => setActiveTab('upload')}
                className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                Upload Resume
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('recruiter-jobs')}
                className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                Add Job Role
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {toastError && (
            <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 flex items-center justify-between">
              <span>{toastError}</span>
              <button
                type="button"
                onClick={() => setToastError(null)}
                className="text-xs font-medium text-red-700 hover:underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'profile' ? (
            <ProfileView user={user} profile={profile} onSaveProfile={handleSaveProfile} />
          ) : user.role === 'recruiter' ? (
            <RecruiterWorkspace
              user={user}
              profile={profile as RecruiterProfile | null}
              activeSection={activeTab}
              jobs={jobs}
              selectedJobId={recruiterJobId}
              skillFilter={skillFilter}
              onChangeJobFilter={setRecruiterJobId}
              onChangeSkillFilter={setSkillFilter}
              candidates={sharedCandidates}
              shortlist={shortlist}
              onCreateJob={handleCreateJob}
              onDeleteJob={handleDeleteJob}
              onShortlistCandidate={handleShortlistCandidate}
              onUpdateShortlist={handleUpdateShortlist}
              onRemoveShortlist={handleRemoveShortlist}
              onDownloadCandidateReport={handleDownloadReport}
              onNavigate={setActiveTab}
            />
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  user={user}
                  dashboard={dashboard}
                  onNavigate={setActiveTab}
                  onDownloadReport={handleDownloadReport}
                  onUploadJobDescription={handleUploadJobDescription}
                  onAfterUploadJob={(job, targetTab) => {
                    setSelectedJobId(job.id);
                    if (token && selectedResume) {
                      runJobMatch(token, selectedResume.id, job.id);
                    }
                    if (targetTab) {
                      setActiveTab(targetTab);
                    }
                  }}
                />
              )}
              {activeTab === 'upload' && (
                <UploadResumeView
                  currentUserId={user.id}
                  resumes={resumes}
                  jobs={jobs}
                  selectedResumeId={selectedResumeId}
                  onSelectResume={(id) => {
                    setSelectedResumeId(id);
                    if (token) runJobMatch(token, id, selectedJobId ?? undefined);
                  }}
                  onUploadFile={handleUploadResume}
                  onDeleteResume={handleDeleteResume}
                  onReanalyze={handleReanalyzeResume}
                  onOpenAnalysis={(id) => {
                    setSelectedResumeId(id);
                    setActiveTab('analysis');
                  }}
                  onUploadJobDescription={handleUploadJobDescription}
                  onDeleteCustomJob={handleDeleteCustomJob}
                  onMatchCustomJob={(resumeId, jobId) => {
                    setSelectedResumeId(resumeId);
                    setSelectedJobId(jobId);
                    if (token) runJobMatch(token, resumeId, jobId);
                    setActiveTab('matching');
                  }}
                  onStartMockInterview={(resumeId, jobId) => {
                    setSelectedResumeId(resumeId);
                    setSelectedJobId(jobId);
                    setActiveTab('interview');
                  }}
                  uploading={uploading}
                  uploadError={uploadError}
                />
              )}
              {activeTab === 'analysis' && (
                <ResumeAnalysisView
                  resumes={resumes}
                  selectedResume={selectedResume}
                  onSelectResume={(id) => {
                    setSelectedResumeId(id);
                    if (token) runJobMatch(token, id, selectedJobId ?? undefined);
                  }}
                  onDownloadReport={handleDownloadReport}
                  onNavigate={setActiveTab}
                />
              )}
              {activeTab === 'matching' && (
                <JobMatchingView
                  currentUserId={user.id}
                  resumes={resumes}
                  selectedResume={selectedResume}
                  onSelectResume={(id) => setSelectedResumeId(id)}
                  jobs={jobs}
                  selectedJobId={selectedJobId}
                  onRunMatch={(resumeId, jobId) =>
                    token ? runJobMatch(token, resumeId, jobId) : Promise.resolve()
                  }
                  onUploadJobDescription={handleUploadJobDescription}
                  onDeleteCustomJob={handleDeleteCustomJob}
                  onStartMockInterview={(resumeId, jobId) => {
                    setSelectedResumeId(resumeId);
                    setSelectedJobId(jobId);
                    setActiveTab('interview');
                  }}
                  selectedMatch={selectedMatch}
                  allComparisons={allComparisons}
                  loading={matchLoading}
                  onNavigate={setActiveTab}
                />
              )}
              {activeTab === 'interview' && (
                <MockInterviewView
                  resumes={resumes}
                  selectedResume={selectedResume}
                  jobs={jobs}
                  selectedJobId={selectedJobId}
                  sessions={mockSessions}
                  onStartSession={handleStartMockSession}
                  onSubmitAnswer={handleSubmitMockAnswer}
                  onDeleteSession={handleDeleteMockSession}
                  onDownloadQaPdf={handleDownloadMockQaPdf}
                  onNavigate={setActiveTab}
                />
              )}
              {activeTab === 'career' && (
                <CareerRecommendationsView
                  resumes={resumes}
                  selectedResume={selectedResume}
                  onSelectResume={(id) => setSelectedResumeId(id)}
                  evaluation={evaluation}
                  onRetrainModels={handleRetrainModels}
                  retraining={retraining}
                />
              )}
              {activeTab === 'skillgap' && (
                <SkillGapView
                  resumes={resumes}
                  selectedResume={selectedResume}
                  onSelectResume={(id) => setSelectedResumeId(id)}
                  jobs={jobs}
                  selectedMatch={selectedMatch}
                  onRunMatch={(resumeId, jobId) =>
                    token ? runJobMatch(token, resumeId, jobId) : Promise.resolve()
                  }
                  onGenerateRoadmap={handleGenerateRoadmap}
                />
              )}
              {activeTab === 'roadmap' && (
                <LearningRoadmapView
                  jobs={jobs}
                  roadmaps={roadmaps}
                  selectedResume={selectedResume}
                  onGenerateRoadmap={handleGenerateRoadmap}
                  onToggleMilestone={handleToggleMilestone}
                />
              )}
              {activeTab === 'history' && (
                <AnalysisHistoryView
                  resumes={resumes}
                  onOpenAnalysis={(id) => {
                    setSelectedResumeId(id);
                    setActiveTab('analysis');
                  }}
                  onDownloadReport={handleDownloadReport}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
