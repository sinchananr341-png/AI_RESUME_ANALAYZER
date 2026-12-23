import { useState, type ChangeEvent } from 'react';
import {
  FileText,
  Upload,
  Trash2,
  Download,
  RefreshCw,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Eye,
  Briefcase,
  MessageSquare,
  Plus,
} from 'lucide-react';
import {
  ScoreBreakdownBarChart,
  JobCompatibilityBarChart,
} from './Charts';
import { JobDescriptionUploaderCard } from './JobDescriptionUploader';
import type {
  DashboardResponse,
  JobDescription,
  JobMatchComparison,
  ResumeRecord,
  UserAccount,
} from '../types';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso: string): string {
  const d = new Date(iso.endsWith('Z') ? iso : `${iso}Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// 1. MAIN DASHBOARD
export function DashboardView({
  user,
  dashboard,
  onNavigate,
  onDownloadReport,
  onUploadJobDescription,
  onAfterUploadJob,
}: {
  user: UserAccount;
  dashboard: DashboardResponse | null;
  onNavigate: (tab: string) => void;
  onDownloadReport: (resumeId: number, filename: string) => void;
  onUploadJobDescription: (formData: FormData) => Promise<JobDescription | null>;
  onAfterUploadJob: (job: JobDescription, targetTab?: string) => void;
}) {
  const [showJdPanel, setShowJdPanel] = useState(false);
  const [recentUploadedJob, setRecentUploadedJob] = useState<JobDescription | null>(null);

  const latest = dashboard?.latestResume ?? null;
  const topMatches = dashboard?.topMatches ?? [];
  const history = dashboard?.analysisHistory ?? [];

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Welcome back, {user.full_name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track resume quality diagnostics, TF-IDF job compatibility, and AI career predictions in one workspace.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            <span>Upload Resume</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowJdPanel((v) => !v);
              setRecentUploadedJob(null);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            <Briefcase className="w-4 h-4" />
            <span>{showJdPanel ? 'Close JD Upload' : 'Upload Job Description'}</span>
          </button>
          {latest && (
            <button
              type="button"
              onClick={() => onDownloadReport(latest.id, latest.filename)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Export PDF Report</span>
            </button>
          )}
        </div>
      </div>

      {showJdPanel && (
        <JobDescriptionUploaderCard
          title="Upload Job Description from Dashboard"
          subtitle="Upload a .pdf or .txt job description or paste requirements to match your resume and unlock tailored Mock Interviews."
          onUploadJobDescription={onUploadJobDescription}
          onUploaded={(created) => {
            setRecentUploadedJob(created);
            setShowJdPanel(false);
            onAfterUploadJob(created);
          }}
          onCancel={() => setShowJdPanel(false)}
        />
      )}

      {recentUploadedJob && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-emerald-950">
              Job Description Saved: {recentUploadedJob.title} ({recentUploadedJob.company})
            </div>
            <div className="text-xs text-emerald-800 mt-0.5">
              Extracted {recentUploadedJob.required_technical_skills.length} technical skills and{' '}
              {recentUploadedJob.required_soft_skills.length} soft skills.
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onAfterUploadJob(recentUploadedJob, 'matching')}
              className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
            >
              View Job Match
            </button>
            <button
              type="button"
              onClick={() => onAfterUploadJob(recentUploadedJob, 'interview')}
              className="rounded-lg border border-emerald-700 bg-white px-3.5 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-50 whitespace-nowrap"
            >
              Start Mock Interview
            </button>
          </div>
        </div>
      )}

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total Resumes Analyzed</div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {dashboard?.totalResumesAnalyzed ?? 0}
          </div>
          <div className="mt-2 text-xs text-slate-500">Stored securely in your workspace</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Latest Resume Quality Score</div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {dashboard?.latestScore !== null && dashboard?.latestScore !== undefined
              ? `${dashboard.latestScore}/100`
              : '—'}
          </div>
          <div className="mt-2 text-xs text-slate-500">Structural &amp; skill completeness (not hiring odds)</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Matching Job Roles (&ge; 50%)</div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-blue-600">
            {dashboard?.matchingRolesCount ?? 0}
            <span className="text-base font-normal text-slate-400"> / {dashboard?.totalJobRoles ?? 8}</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">Evaluated via TF-IDF &amp; Cosine Similarity</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Primary Career Prediction</div>
          <div className="mt-2 font-display text-lg font-bold text-slate-900 truncate">
            {latest?.prediction?.predicted_role ?? 'Upload a resume'}
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            {latest?.prediction
              ? `ANN Confidence: ${latest.prediction.confidence}%`
              : 'Run ML classifier on your PDF'}
          </div>
        </div>
      </div>

      {!latest ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <FileText className="w-10 h-10 text-slate-400 mx-auto" />
          <h2 className="mt-4 font-display text-lg font-semibold text-slate-900">No resumes uploaded yet</h2>
          <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">
            Upload a PDF resume (up to 5 MB) to extract your skills, evaluate resume quality, match job roles, and generate a personalized learning roadmap.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span>Upload First Resume</span>
            </button>
            <button
              type="button"
              onClick={() => setShowJdPanel(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
            >
              <Briefcase className="w-4 h-4" />
              <span>Upload Job Description</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Top Career Matches & Suggestions */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Recommended Career Paths
                  </h2>
                  <p className="text-xs text-slate-500">
                    {latest.filename} · ANN &amp; TF-IDF multi-role benchmark
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('career')}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Full ML Breakdown</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="divide-y divide-slate-100">
                {topMatches.map((m) => (
                  <div key={m.jobId} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">{m.jobTitle}</div>
                      <div className="text-xs text-slate-500">
                        TF-IDF Cosine: <span className="font-mono tabular-nums">{m.tfidfCosinePct}%</span>
                        <span className="mx-1.5">·</span>
                        Skill Coverage: <span className="font-mono tabular-nums">{m.coveragePct}%</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                        {m.compatibilityPct}%
                      </div>
                      <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1">
                        <div
                          className="h-full bg-blue-600 rounded-full"
                          style={{ width: `${m.compatibilityPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Skill Improvement Suggestions
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('roadmap')}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>View Learning Roadmap</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <ul className="space-y-2.5 text-sm text-slate-700">
                {(latest.analysis?.suggestions ?? []).slice(0, 4).map((tip, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="font-mono text-xs text-slate-400 mt-0.5 tabular-nums">0{i + 1}.</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right Column: Recent History & Quick Actions */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 mb-4">Quick Actions</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowJdPanel(true);
                    setRecentUploadedJob(null);
                  }}
                  className="rounded-lg border border-slate-200 px-3.5 py-2.5 text-left hover:bg-slate-50 transition-colors"
                >
                  <div className="text-sm font-medium text-slate-900">Upload Job Description</div>
                  <div className="text-xs text-slate-500 mt-0.5">Add PDF, TXT, or pasted JD</div>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('interview')}
                  className="rounded-lg border border-slate-200 px-3.5 py-2.5 text-left hover:bg-slate-50 transition-colors"
                >
                  <div className="text-sm font-medium text-slate-900">AI Mock Interview</div>
                  <div className="text-xs text-slate-500 mt-0.5">Practice tailored Q&amp;A</div>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('skillgap')}
                  className="rounded-lg border border-slate-200 px-3.5 py-2.5 text-left hover:bg-slate-50 transition-colors"
                >
                  <div className="text-sm font-medium text-slate-900">Skill Gap Matrix</div>
                  <div className="text-xs text-slate-500 mt-0.5">Identify priority gaps</div>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('roadmap')}
                  className="rounded-lg border border-slate-200 px-3.5 py-2.5 text-left hover:bg-slate-50 transition-colors"
                >
                  <div className="text-sm font-medium text-slate-900">Learning Roadmap</div>
                  <div className="text-xs text-slate-500 mt-0.5">4-stage milestone plan</div>
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-base font-semibold text-slate-900">Recent Analysis History</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('history')}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
                >
                  See All
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {history.slice(0, 5).map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">{item.filename}</div>
                      <div className="text-xs text-slate-500">
                        {item.predicted_role ?? 'Pending'} · {formatDate(item.analyzed_at)}
                      </div>
                    </div>
                    <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 shrink-0">
                      {item.quality_score}/100
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// 2. UPLOAD RESUME & JOB DESCRIPTION MODULE
export function UploadResumeView({
  currentUserId,
  resumes,
  jobs,
  selectedResumeId,
  onSelectResume,
  onUploadFile,
  onDeleteResume,
  onReanalyze,
  onOpenAnalysis,
  onUploadJobDescription,
  onDeleteCustomJob,
  onMatchCustomJob,
  onStartMockInterview,
  uploading,
  uploadError,
}: {
  currentUserId: number;
  resumes: ResumeRecord[];
  jobs: JobDescription[];
  selectedResumeId: number | null;
  onSelectResume: (id: number) => void;
  onUploadFile: (file: File) => Promise<void>;
  onDeleteResume: (id: number) => Promise<void>;
  onReanalyze: (id: number) => Promise<void>;
  onOpenAnalysis: (id: number) => void;
  onUploadJobDescription: (formData: FormData) => Promise<JobDescription | null>;
  onDeleteCustomJob: (jobId: number) => Promise<void>;
  onMatchCustomJob: (resumeId: number, jobId: number) => void;
  onStartMockInterview: (resumeId: number, jobId: number) => void;
  uploading: boolean;
  uploadError: string | null;
}) {
  const [previewId, setPreviewId] = useState<number | null>(selectedResumeId);
  const [localError, setLocalError] = useState<string | null>(null);
  const [savedJdBanner, setSavedJdBanner] = useState<JobDescription | null>(null);

  const activePreview = resumes.find((r) => r.id === (previewId ?? selectedResumeId)) ?? resumes[0] ?? null;
  const customJobs = jobs.filter((j) => j.is_system_role === 0 && j.created_by_user_id === currentUserId);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setLocalError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setLocalError('Invalid format. Only PDF files (.pdf) are allowed.');
      return;
    }
    if (file.size === 0) {
      setLocalError('Selected file is empty (0 bytes).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setLocalError('File exceeds the 5 MB maximum file size limit.');
      return;
    }

    await onUploadFile(file);
  }

  return (
    <div className="space-y-8">
      <div className="pb-5 border-b border-slate-200">
        <h1 className="font-display text-2xl font-bold text-slate-900">Upload Resume &amp; Job Description</h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload your PDF resume (max 5 MB) and your target Job Description here. CareerAI extracts readable text and parses skills without fabricating missing information.
        </p>
      </div>

      {/* Upload Dropzone */}
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <Upload className="w-8 h-8 text-slate-500 mx-auto" />
        <h2 className="mt-3 font-display text-base font-semibold text-slate-900">
          Select PDF Resume for Extraction &amp; Analysis
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Supported format: PDF (.pdf) · Maximum size: 5 MB · Embedded text required
        </p>
        <div className="mt-5">
          <label className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 cursor-pointer transition-colors">
            <Upload className="w-4 h-4" />
            <span>{uploading ? 'Extracting & Analyzing...' : 'Choose PDF File'}</span>
            <input
              type="file"
              accept=".pdf,application/pdf"
              disabled={uploading}
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>
        </div>

        {(localError || uploadError) && (
          <div className="mt-4 max-w-lg mx-auto rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 flex items-center gap-2 justify-center">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{localError || uploadError}</span>
          </div>
        )}
      </div>

      {/* Uploaded Resumes List + Extracted Text Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Uploaded Resumes ({resumes.length})
            </h3>
          </div>

          {resumes.length === 0 ? (
            <div className="p-6 text-sm text-slate-500 text-center">No resumes uploaded yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {resumes.map((r) => {
                const isSelected = activePreview?.id === r.id;
                return (
                  <div
                    key={r.id}
                    className={`p-4 transition-colors ${isSelected ? 'bg-slate-50' : 'hover:bg-slate-50/60'}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewId(r.id);
                          onSelectResume(r.id);
                        }}
                        className="text-left min-w-0 flex-1"
                      >
                        <div className="text-sm font-medium text-slate-900 truncate">{r.filename}</div>
                        <div className="mt-1 text-xs text-slate-500 tabular-nums">
                          {formatBytes(r.file_size)} · {r.word_count} words · {formatDate(r.uploaded_at)}
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          title="Preview text"
                          onClick={() => {
                            setPreviewId(r.id);
                            onSelectResume(r.id);
                          }}
                          className="p-2 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/60"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Re-analyze resume"
                          onClick={() => onReanalyze(r.id)}
                          className="p-2 rounded-md text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Delete resume"
                          onClick={() => onDeleteResume(r.id)}
                          className="p-2 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs">
                      <span className="text-slate-600">
                        Quality Score:{' '}
                        <strong className="font-mono tabular-nums text-slate-900">
                          {r.analysis?.quality_score ?? '—'}/100
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenAnalysis(r.id)}
                        className="font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
                      >
                        <span>Analyze</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Text Preview Pane */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h3 className="font-display text-sm font-semibold text-slate-900 truncate">
                {activePreview ? `Extracted Text Preview — ${activePreview.filename}` : 'Extracted Text Preview'}
              </h3>
            </div>
            {activePreview && (
              <button
                type="button"
                onClick={() => onOpenAnalysis(activePreview.id)}
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
              >
                Open Full Analysis
              </button>
            )}
          </div>

          <div className="p-5 flex-1">
            {activePreview ? (
              <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-4 max-h-[420px] overflow-y-auto">
                {activePreview.extracted_text}
              </pre>
            ) : (
              <div className="py-16 text-center text-sm text-slate-500">
                Select or upload a PDF resume to preview extracted text.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Upload Job Description Section inside Upload Resume */}
      <div className="pt-2 space-y-6">
        <JobDescriptionUploaderCard
          title="Upload Job Description"
          subtitle="Upload a .pdf or .txt job description (or paste JD text) right here alongside your resume, then match or launch an AI Mock Interview."
          onUploadJobDescription={onUploadJobDescription}
          onUploaded={(created) => setSavedJdBanner(created)}
        />

        {savedJdBanner && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-emerald-950">
                Job Description Added: {savedJdBanner.title} ({savedJdBanner.company})
              </div>
              <div className="text-xs text-emerald-800 mt-0.5">
                {savedJdBanner.required_technical_skills.length > 0
                  ? `Extracted skills: ${savedJdBanner.required_technical_skills.join(', ')}`
                  : 'Ready for TF-IDF compatibility matching & Mock Interview.'}
              </div>
            </div>
            {activePreview && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onMatchCustomJob(activePreview.id, savedJdBanner.id)}
                  className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                >
                  Match Against Resume
                </button>
                <button
                  type="button"
                  onClick={() => onStartMockInterview(activePreview.id, savedJdBanner.id)}
                  className="rounded-lg border border-emerald-700 bg-white px-3.5 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-50 whitespace-nowrap"
                >
                  Start Mock Interview
                </button>
              </div>
            )}
          </div>
        )}

        {customJobs.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Your Uploaded Job Descriptions ({customJobs.length})
              </h3>
            </div>
            <div className="divide-y divide-slate-100">
              {customJobs.map((job) => (
                <div key={job.id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">
                      {job.title} <span className="text-slate-400 font-normal">· {job.company}</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500 truncate">
                      Skills: {job.required_technical_skills.length > 0 ? job.required_technical_skills.join(', ') : 'General role keywords'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {activePreview && (
                      <>
                        <button
                          type="button"
                          onClick={() => onMatchCustomJob(activePreview.id, job.id)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                        >
                          Match
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartMockInterview(activePreview.id, job.id)}
                          className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                        >
                          Mock Interview
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      title="Delete custom job description"
                      onClick={() => onDeleteCustomJob(job.id)}
                      className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// 3. RESUME ANALYSIS MODULE
export function ResumeAnalysisView({
  resumes,
  selectedResume,
  onSelectResume,
  onDownloadReport,
  onNavigate,
}: {
  resumes: ResumeRecord[];
  selectedResume: ResumeRecord | null;
  onSelectResume: (id: number) => void;
  onDownloadReport: (resumeId: number, filename: string) => void;
  onNavigate: (tab: string) => void;
}) {
  if (!selectedResume) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
        <FileText className="w-10 h-10 text-slate-400 mx-auto" />
        <h2 className="mt-4 font-display text-lg font-semibold text-slate-900">No Resume Selected</h2>
        <p className="mt-1 text-sm text-slate-600">Upload a PDF resume first to inspect parsed fields and quality diagnostics.</p>
        <button
          type="button"
          onClick={() => onNavigate('upload')}
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
        >
          Go to Upload Resume
        </button>
      </div>
    );
  }

  const analysis = selectedResume.analysis;

  return (
    <div className="space-y-8">
      {/* Header + Resume Selector */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">AI Resume Analysis</h1>
          <p className="mt-1 text-sm text-slate-600">
            Extracted profile entities, skill verification, and structural quality assessment.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Select resume to analyze"
            value={selectedResume.id}
            onChange={(e) => onSelectResume(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.filename}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onDownloadReport(selectedResume.id, selectedResume.filename)}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Download PDF Report</span>
          </button>
        </div>
      </div>

      {/* Quality Score Overview + Disclaimer */}
      {analysis && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500">Overall Resume Quality Score</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-5xl font-bold tabular-nums text-slate-900">
                  {analysis.quality_score}
                </span>
                <span className="text-lg text-slate-400 font-mono">/100</span>
              </div>
              <div className="mt-4 space-y-2 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Completeness</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">{analysis.completeness_score}%</span>
                </div>
                <div className="flex justify-between">
                  <span>Technical Skill Depth</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">{analysis.technical_score}%</span>
                </div>
                <div className="flex justify-between">
                  <span>Projects Documentation</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">{analysis.project_score}%</span>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
              <strong className="text-slate-700">Methodology Note:</strong> Resume Quality Score reflects document completeness, verified skill density, and project structure. It is distinct from job compatibility and does not represent a probability of getting hired.
            </div>
          </div>

          <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
              Section-by-Section Quality Breakdown
            </h2>
            <ScoreBreakdownBarChart analysis={analysis} />
          </div>
        </div>
      )}

      {/* Strictly Non-Fabricated Extracted Resume Fields */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Extracted Candidate Information
          </h2>
          <span className="text-xs text-slate-500">
            Unavailable fields are marked &ldquo;Not provided&rdquo; without fabrication
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
          <div>
            <div className="text-xs font-medium text-slate-500">Candidate Name</div>
            <div className="mt-1 font-medium text-slate-900">
              {selectedResume.candidate_name ?? <span className="text-slate-400 italic">Not provided</span>}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Email Address</div>
            <div className="mt-1 font-medium text-slate-900">
              {selectedResume.email ?? <span className="text-slate-400 italic">Not provided</span>}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Phone Number</div>
            <div className="mt-1 font-mono text-slate-900 tabular-nums">
              {selectedResume.phone ?? <span className="font-sans text-slate-400 italic">Not provided</span>}
            </div>
          </div>
        </div>

        <div className="mt-6 pt-6 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
          <div>
            <div className="text-xs font-medium text-slate-500 mb-2">Education</div>
            {selectedResume.education.length > 0 ? (
              <ul className="space-y-1.5 text-slate-700">
                {selectedResume.education.map((edu, i) => (
                  <li key={i} className="leading-snug">• {edu}</li>
                ))}
              </ul>
            ) : (
              <span className="text-slate-400 italic">Not provided</span>
            )}
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500 mb-2">Certifications</div>
            {selectedResume.certifications.length > 0 ? (
              <ul className="space-y-1.5 text-slate-700">
                {selectedResume.certifications.map((cert, i) => (
                  <li key={i} className="leading-snug">• {cert}</li>
                ))}
              </ul>
            ) : (
              <span className="text-slate-400 italic">Not provided</span>
            )}
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500 mb-2">Projects</div>
            {selectedResume.projects.length > 0 ? (
              <ul className="space-y-1.5 text-slate-700">
                {selectedResume.projects.map((proj, i) => (
                  <li key={i} className="leading-snug">• {proj}</li>
                ))}
              </ul>
            ) : (
              <span className="text-slate-400 italic">Not provided</span>
            )}
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500 mb-2">Work Experience / Internships</div>
            {selectedResume.experience.length > 0 ? (
              <ul className="space-y-1.5 text-slate-700">
                {selectedResume.experience.map((exp, i) => (
                  <li key={i} className="leading-snug">• {exp}</li>
                ))}
              </ul>
            ) : (
              <span className="text-slate-400 italic">Not provided</span>
            )}
          </div>
        </div>
      </div>

      {/* Skills & Keywords */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 mb-2.5">
              Technical Skills ({selectedResume.technical_skills.length})
            </h2>
            {selectedResume.technical_skills.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {selectedResume.technical_skills.map((skill) => (
                  <div
                    key={skill}
                    className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 truncate"
                  >
                    {skill}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400 italic">No recognized technical skills extracted.</p>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-2.5">
              Soft Skills ({selectedResume.soft_skills.length})
            </h2>
            {selectedResume.soft_skills.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {selectedResume.soft_skills.map((skill) => (
                  <div
                    key={skill}
                    className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 truncate"
                  >
                    {skill}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400 italic">Not provided in resume text.</p>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-3">
            High-Frequency Resume Keywords
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2 font-medium">Keyword</th>
                  <th className="py-2 font-medium text-right">Occurrences</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(analysis?.keywords ?? []).slice(0, 10).map((kw) => (
                  <tr key={kw.term}>
                    <td className="py-2 font-mono text-xs text-slate-800">{kw.term}</td>
                    <td className="py-2 font-mono text-xs text-slate-600 text-right tabular-nums">{kw.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Strengths, Missing Info & Suggestions */}
      {analysis && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Identified Strengths</span>
            </h3>
            <ul className="space-y-2 text-sm text-slate-700">
              {analysis.strengths.length > 0 ? (
                analysis.strengths.map((s, i) => <li key={i}>• {s}</li>)
              ) : (
                <li className="text-slate-400">No strengths recorded yet.</li>
              )}
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600" />
              <span>Missing Information</span>
            </h3>
            <ul className="space-y-2 text-sm text-slate-700">
              {analysis.missing_info.length > 0 ? (
                analysis.missing_info.map((m, i) => <li key={i}>• {m}</li>)
              ) : (
                <li className="text-emerald-700">All major resume sections detected.</li>
              )}
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
              Improvement Suggestions
            </h3>
            <ul className="space-y-2 text-sm text-slate-700">
              {analysis.suggestions.length > 0 ? (
                analysis.suggestions.map((tip, i) => <li key={i}>• {tip}</li>)
              ) : (
                <li className="text-emerald-700">Resume meets core structural benchmarks.</li>
              )}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

// 4. JOB MATCHING MODULE (With Custom JD Upload/Paste & Mock Interview Launch)
export function JobMatchingView({
  currentUserId,
  resumes,
  selectedResume,
  onSelectResume,
  jobs,
  selectedJobId,
  onRunMatch,
  onUploadJobDescription,
  onDeleteCustomJob,
  onStartMockInterview,
  selectedMatch,
  allComparisons,
  loading,
  onNavigate,
}: {
  currentUserId: number;
  resumes: ResumeRecord[];
  selectedResume: ResumeRecord | null;
  onSelectResume: (id: number) => void;
  jobs: JobDescription[];
  selectedJobId: number | null;
  onRunMatch: (resumeId: number, jobId: number) => Promise<void>;
  onUploadJobDescription: (formData: FormData) => Promise<JobDescription | null>;
  onDeleteCustomJob: (jobId: number) => Promise<void>;
  onStartMockInterview: (resumeId: number, jobId: number) => void;
  selectedMatch: JobMatchComparison | null;
  allComparisons: JobMatchComparison[];
  loading: boolean;
  onNavigate: (tab: string) => void;
}) {
  const [showJdUploader, setShowJdUploader] = useState(false);
  const [jdTitle, setJdTitle] = useState('');
  const [jdCompany, setJdCompany] = useState('');
  const [jdText, setJdText] = useState('');
  const [jdFile, setJdFile] = useState<File | null>(null);
  const [jdUploading, setJdUploading] = useState(false);
  const [jdError, setJdError] = useState<string | null>(null);

  async function handleSubmitCustomJd(e: React.FormEvent) {
    e.preventDefault();
    setJdError(null);
    if (!jdFile && jdText.trim().length < 20) {
      setJdError('Please upload a JD file (.pdf or .txt) or paste at least 20 characters of job description text.');
      return;
    }

    setJdUploading(true);
    try {
      const fd = new FormData();
      if (jdTitle.trim()) fd.append('title', jdTitle.trim());
      if (jdCompany.trim()) fd.append('company', jdCompany.trim());
      if (jdText.trim()) fd.append('description', jdText.trim());
      if (jdFile) fd.append('jdFile', jdFile);

      const created = await onUploadJobDescription(fd);
      if (created && selectedResume) {
        await onRunMatch(selectedResume.id, created.id);
      }
      setJdTitle('');
      setJdCompany('');
      setJdText('');
      setJdFile(null);
      setShowJdUploader(false);
    } catch (err) {
      setJdError(err instanceof Error ? err.message : 'Unable to upload job description.');
    } finally {
      setJdUploading(false);
    }
  }

  const activeJob = jobs.find((j) => j.id === (selectedJobId ?? selectedMatch?.jobId)) ?? jobs[0];

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Job Descriptions &amp; Compatibility Matcher</h1>
          <p className="mt-1 text-sm text-slate-600">
            Upload your own Job Description (PDF, TXT, or pasted text) or pick a benchmark role, then compare with TF-IDF Cosine Similarity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setShowJdUploader((v) => !v);
              setJdError(null);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{showJdUploader ? 'Close JD Upload' : 'Upload / Paste Job Description'}</span>
          </button>

          {selectedResume && (
            <>
              <select
                aria-label="Resume selection"
                value={selectedResume.id}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  onSelectResume(id);
                  if (activeJob) onRunMatch(id, activeJob.id);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.filename}
                  </option>
                ))}
              </select>

              <select
                aria-label="Job role selection"
                value={activeJob?.id ?? ''}
                onChange={(e) => onRunMatch(selectedResume.id, Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 max-w-xs"
              >
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title} ({j.company})
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
      </div>

      {/* Upload or Paste Custom Job Description Panel */}
      {showJdUploader && (
        <form onSubmit={handleSubmitCustomJd} className="rounded-xl border border-blue-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Upload or Paste a Job Description
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Required skills are automatically extracted for TF-IDF matching and tailored Mock Interviews.
              </p>
            </div>
          </div>

          {jdError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
              {jdError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Job Title</label>
              <input
                type="text"
                value={jdTitle}
                onChange={(e) => setJdTitle(e.target.value)}
                placeholder="e.g. Junior Full-Stack Python Developer"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Company (Optional)</label>
              <input
                type="text"
                value={jdCompany}
                onChange={(e) => setJdCompany(e.target.value)}
                placeholder="e.g. Infosys / Custom Target Role"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Option A: Upload Job Description File (.pdf or .txt, max 5 MB)
            </label>
            <input
              type="file"
              accept=".pdf,.txt,application/pdf,text/plain"
              onChange={(e) => setJdFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border file:border-slate-300 file:bg-slate-50 file:px-4 file:py-2 file:text-xs file:font-medium file:text-slate-800 hover:file:bg-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Option B: Or Paste Full Job Description Text
            </label>
            <textarea
              rows={5}
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="Paste the role responsibilities, required technical stack, and qualifications here..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowJdUploader(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={jdUploading}
              className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {jdUploading ? 'Saving & Matching...' : 'Save Job Description & Match'}
            </button>
          </div>
        </form>
      )}

      {!selectedResume ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <Briefcase className="w-10 h-10 text-slate-400 mx-auto" />
          <h2 className="mt-4 font-display text-lg font-semibold text-slate-900">Upload a Resume to Compare Roles</h2>
          <p className="mt-1 text-sm text-slate-600">
            You can upload your Job Description above right now, and upload a PDF Resume to compute compatibility &amp; start a Mock Interview.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
          >
            Upload Resume
          </button>
        </div>
      ) : (
        <>
          {/* Selected Role Deep Dive */}
          {activeJob && selectedMatch && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-medium text-slate-500">
                      {activeJob.company} · {activeJob.experience_level}
                    </div>
                    <h2 className="mt-1 font-display text-xl font-bold text-slate-900">{activeJob.title}</h2>
                  </div>
                  {activeJob.is_system_role === 0 && activeJob.created_by_user_id === currentUserId && (
                    <button
                      type="button"
                      title="Delete custom job description"
                      onClick={() => onDeleteCustomJob(activeJob.id)}
                      className="p-2 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <p className="text-sm text-slate-600 leading-relaxed max-h-36 overflow-y-auto">
                  {activeJob.description}
                </p>

                <div className="pt-4 border-t border-slate-100 grid grid-cols-3 gap-3">
                  <div>
                    <div className="text-xs text-slate-500">Compatibility</div>
                    <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-blue-600">
                      {selectedMatch.compatibilityPct}%
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">TF-IDF Cosine</div>
                    <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                      {selectedMatch.tfidfCosinePct}%
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Skill Coverage</div>
                    <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                      {selectedMatch.coveragePct}%
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 space-y-3 text-sm">
                  <div>
                    <div className="text-xs font-medium text-emerald-700 mb-1.5">
                      Matched Skills ({selectedMatch.matchedSkills.length})
                    </div>
                    <div className="text-slate-800">
                      {selectedMatch.matchedSkills.length > 0
                        ? selectedMatch.matchedSkills.join(' · ')
                        : 'No matching skills found'}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-red-700 mb-1.5">
                      Missing Technical Skills ({selectedMatch.missingTechnicalSkills.length})
                    </div>
                    <div className="text-slate-700">
                      {selectedMatch.missingTechnicalSkills.length > 0
                        ? selectedMatch.missingTechnicalSkills.join(' · ')
                        : 'All required technical skills matched'}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-amber-700 mb-1.5">
                      Missing Soft Skills ({selectedMatch.missingSoftSkills.length})
                    </div>
                    <div className="text-slate-700">
                      {selectedMatch.missingSoftSkills.length > 0
                        ? selectedMatch.missingSoftSkills.join(' · ')
                        : 'All required soft skills matched'}
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onStartMockInterview(selectedResume.id, activeJob.id)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>Start Mock Interview for This Job &amp; Resume</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      Multi-Role Compatibility Benchmark
                    </h2>
                    <p className="text-xs text-slate-500">
                      Comparing {selectedResume.filename} against all {allComparisons.length} roles simultaneously
                    </p>
                  </div>
                  {loading && <span className="text-xs text-slate-500">Recalculating...</span>}
                </div>
                <JobCompatibilityBarChart matches={allComparisons} />
              </div>
            </div>
          )}

      {/* Full Comparison Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="font-display text-base font-semibold text-slate-900">
            All Roles Comparison Matrix
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium text-slate-500">
                <th className="py-3 px-6">Job Role</th>
                <th className="py-3 px-4 text-right">TF-IDF Cosine</th>
                <th className="py-3 px-4 text-right">Skill Coverage</th>
                <th className="py-3 px-4 text-right">Compatibility</th>
                <th className="py-3 px-6">Priority Missing Skills</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {allComparisons.map((row) => (
                <tr
                  key={row.jobId}
                  onClick={() => onRunMatch(selectedResume.id, row.jobId)}
                  className={`cursor-pointer transition-colors ${
                    row.jobId === selectedMatch?.jobId ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="py-3 px-6 font-medium text-slate-900">
                    {row.jobTitle}
                    <div className="text-xs font-normal text-slate-500">{row.company}</div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {row.tfidfCosinePct}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {row.coveragePct}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-blue-600">
                    {row.compatibilityPct}%
                  </td>
                  <td className="py-3 px-6 text-xs text-slate-600">
                    {row.prioritySkills.length > 0 ? row.prioritySkills.join(', ') : 'None'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}
    </div>
  );
}
