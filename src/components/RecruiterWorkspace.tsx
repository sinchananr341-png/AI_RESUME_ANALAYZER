import { useState, type FormEvent } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Download,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type {
  JobDescription,
  RecruiterProfile,
  SharedCandidateMatch,
  ShortlistedCandidateRow,
  UserAccount,
} from '../types';

export function RecruiterWorkspace({
  user,
  profile,
  activeSection,
  jobs,
  selectedJobId,
  skillFilter,
  onChangeJobFilter,
  onChangeSkillFilter,
  candidates,
  shortlist,
  onCreateJob,
  onDeleteJob,
  onShortlistCandidate,
  onUpdateShortlist,
  onRemoveShortlist,
  onDownloadCandidateReport,
  onNavigate,
}: {
  user: UserAccount;
  profile: RecruiterProfile | null;
  activeSection: string;
  jobs: JobDescription[];
  selectedJobId: number;
  skillFilter: string;
  onChangeJobFilter: (jobId: number) => void;
  onChangeSkillFilter: (skill: string) => void;
  candidates: SharedCandidateMatch[];
  shortlist: ShortlistedCandidateRow[];
  onCreateJob: (payload: {
    title: string;
    company: string;
    category: string;
    experience_level: string;
    description: string;
    required_technical_skills: string;
    required_soft_skills: string;
  }) => Promise<void>;
  onDeleteJob: (jobId: number) => Promise<void>;
  onShortlistCandidate: (candidate: SharedCandidateMatch, jobId: number) => Promise<void>;
  onUpdateShortlist: (id: number, status: 'shortlisted' | 'reviewed' | 'interview', notes?: string) => Promise<void>;
  onRemoveShortlist: (id: number) => Promise<void>;
  onDownloadCandidateReport: (resumeId: number, filename: string) => void;
  onNavigate: (tab: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState(profile?.company_name ?? '');
  const [category, setCategory] = useState('Python Developer');
  const [expLevel, setExpLevel] = useState('0–2 Years');
  const [description, setDescription] = useState('');
  const [techSkills, setTechSkills] = useState('Python, Django, SQL, REST API, Git');
  const [softSkills, setSoftSkills] = useState('Problem Solving, Communication');
  const [creatingJob, setCreatingJob] = useState(false);
  const [jobError, setJobError] = useState<string | null>(null);
  const [inspected, setInspected] = useState<SharedCandidateMatch | null>(null);

  const selectedJob = jobs.find((j) => j.id === selectedJobId) ?? jobs[0];

  async function handleAddJob(e: FormEvent) {
    e.preventDefault();
    setJobError(null);
    setCreatingJob(true);
    try {
      await onCreateJob({
        title,
        company: company || profile?.company_name || 'Partner Organization',
        category,
        experience_level: expLevel,
        description,
        required_technical_skills: techSkills,
        required_soft_skills: softSkills,
      });
      setTitle('');
      setDescription('');
    } catch (err) {
      setJobError(err instanceof Error ? err.message : 'Unable to add job description.');
    } finally {
      setCreatingJob(false);
    }
  }

  // RECRUITER OVERVIEW
  if (activeSection === 'recruiter-overview') {
    return (
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Recruiter Workspace — {profile?.company_name || user.full_name}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Evaluate opt-in shared candidate resumes against your job descriptions with TF-IDF compatibility scoring.
            </p>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => onNavigate('recruiter-jobs')}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Job Role</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('recruiter-candidates')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <UserCheck className="w-4 h-4" />
              <span>Browse Candidates</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">Opt-In Shared Candidates</div>
            <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900">
              {candidates.length}
            </div>
            <div className="mt-1 text-xs text-slate-500">Explicitly consented to recruiter visibility</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">Active Job Specifications</div>
            <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900">
              {jobs.length}
            </div>
            <div className="mt-1 text-xs text-slate-500">Benchmark &amp; custom organization roles</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">Shortlisted Candidates</div>
            <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-blue-600">
              {shortlist.length}
            </div>
            <div className="mt-1 text-xs text-slate-500">Saved in your hiring pipeline</div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Top Matched Candidates for {selectedJob?.title}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('recruiter-candidates')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Open Candidate Matcher
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {candidates.slice(0, 5).map((cand) => (
              <div key={cand.resume_id} className="py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900">{cand.full_name}</div>
                  <div className="text-xs text-slate-500 truncate">
                    {cand.headline} · {cand.technical_skills.slice(0, 5).join(', ')}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-sm font-semibold tabular-nums text-blue-600">
                    {cand.match?.compatibilityPct ?? 0}% match
                  </div>
                  <div className="text-xs text-slate-500 font-mono tabular-nums">
                    Quality {cand.quality_score}/100
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // CANDIDATE MATCHER
  if (activeSection === 'recruiter-candidates') {
    return (
      <div className="space-y-6">
        <div className="pb-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">Candidate Matcher</h1>
            <p className="mt-1 text-sm text-slate-600 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Displays only candidates who opted into sharing their profiles with recruiters.</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={skillFilter}
                onChange={(e) => onChangeSkillFilter(e.target.value)}
                placeholder="Filter by skill (e.g. Django)..."
                className="rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 w-60"
              />
            </div>

            <select
              aria-label="Compare against job description"
              value={selectedJobId}
              onChange={(e) => onChangeJobFilter(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  Compare: {j.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            {candidates.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                No shared candidates match your current skill filter.
              </div>
            ) : (
              candidates.map((cand) => {
                const isShortlisted = shortlist.some(
                  (s) => s.resume_id === cand.resume_id && s.job_id === selectedJobId
                );
                return (
                  <div
                    key={cand.resume_id}
                    className={`rounded-xl border bg-white p-5 transition-colors ${
                      inspected?.resume_id === cand.resume_id ? 'border-blue-600' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                      <div>
                        <div className="text-base font-semibold text-slate-900">{cand.full_name}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {cand.headline} · {cand.location} · {cand.experience_years} yrs exp
                        </div>
                      </div>

                      <div className="text-left sm:text-right shrink-0">
                        <div className="font-mono text-lg font-bold tabular-nums text-blue-600">
                          {cand.match?.compatibilityPct ?? 0}% Match
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          TF-IDF {cand.match?.tfidfCosinePct ?? 0}% · Coverage {cand.match?.coveragePct ?? 0}%
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 text-xs text-slate-700">
                      <span className="font-medium text-slate-900">Skills:</span>{' '}
                      {cand.technical_skills.join(', ')}
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3 text-xs">
                        <button
                          type="button"
                          onClick={() => setInspected(cand)}
                          className="font-medium text-blue-600 hover:text-blue-700"
                        >
                          View Profile Details
                        </button>
                        <button
                          type="button"
                          onClick={() => onDownloadCandidateReport(cand.resume_id, cand.filename)}
                          className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-900"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>PDF Report</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={isShortlisted}
                        onClick={() => onShortlistCandidate(cand, selectedJobId)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                          isShortlisted
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-900 text-white hover:bg-slate-800'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isShortlisted ? 'Shortlisted' : 'Shortlist Candidate'}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Candidate Detail Drawer */}
          <div className="lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-white p-6 sticky top-6">
              {inspected ? (
                <div className="space-y-4 text-sm">
                  <div className="pb-3 border-b border-slate-100">
                    <h2 className="font-display text-lg font-bold text-slate-900">{inspected.full_name}</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {inspected.degree} · Predicted Role: {inspected.predicted_role}
                    </p>
                  </div>

                  {inspected.match && (
                    <div className="space-y-2 text-xs">
                      <div>
                        <span className="font-semibold text-emerald-700">Matched for {selectedJob?.title}:</span>{' '}
                        {inspected.match.matchedSkills.join(', ') || 'None'}
                      </div>
                      <div>
                        <span className="font-semibold text-red-700">Missing Technical:</span>{' '}
                        {inspected.match.missingTechnicalSkills.join(', ') || 'None'}
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="text-xs font-semibold text-slate-500 mb-1">Education</div>
                    <ul className="space-y-1 text-xs text-slate-700">
                      {inspected.education.length > 0 ? (
                        inspected.education.map((e, i) => <li key={i}>• {e}</li>)
                      ) : (
                        <li className="text-slate-400">Not provided</li>
                      )}
                    </ul>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-slate-500 mb-1">Projects</div>
                    <ul className="space-y-1 text-xs text-slate-700">
                      {inspected.projects.length > 0 ? (
                        inspected.projects.map((p, i) => <li key={i}>• {p}</li>)
                      ) : (
                        <li className="text-slate-400">Not provided</li>
                      )}
                    </ul>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-slate-500 mb-1">Experience</div>
                    <ul className="space-y-1 text-xs text-slate-700">
                      {inspected.experience.length > 0 ? (
                        inspected.experience.map((ex, i) => <li key={i}>• {ex}</li>)
                      ) : (
                        <li className="text-slate-400">Not provided</li>
                      )}
                    </ul>
                  </div>
                </div>
              ) : (
                <div className="py-16 text-center text-sm text-slate-500">
                  Select any candidate card to inspect full extracted education, projects, and skill alignment.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // JOB DESCRIPTIONS MANAGER
  if (activeSection === 'recruiter-jobs') {
    return (
      <div className="space-y-8">
        <div className="pb-5 border-b border-slate-200">
          <h1 className="font-display text-2xl font-bold text-slate-900">Job Descriptions</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create custom role requirements for TF-IDF candidate matching and review platform benchmark roles.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddJob}
            className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4 h-fit"
          >
            <h2 className="font-display text-base font-semibold text-slate-900">Add Job Description</h2>
            {jobError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {jobError}
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Role Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Junior Django Backend Engineer"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Company</label>
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Experience Level</label>
                <input
                  type="text"
                  value={expLevel}
                  onChange={(e) => setExpLevel(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option>Python Developer</option>
                <option>Web Developer</option>
                <option>Django Developer</option>
                <option>Data Analyst</option>
                <option>Software Tester</option>
                <option>Java Developer</option>
                <option>UI/UX Designer</option>
                <option>Machine Learning Engineer</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Required Technical Skills (comma-separated)
              </label>
              <input
                type="text"
                required
                value={techSkills}
                onChange={(e) => setTechSkills(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Required Soft Skills (comma-separated)
              </label>
              <input
                type="text"
                value={softSkills}
                onChange={(e) => setSoftSkills(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Job Description</label>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe responsibilities, stack, and project context..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={creatingJob}
              className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {creatingJob ? 'Publishing Role...' : 'Publish Job Description'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {jobs.map((job) => (
              <div key={job.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-500">
                      {job.company} · {job.category} · {job.experience_level}
                    </div>
                    <h3 className="mt-0.5 font-display text-base font-semibold text-slate-900 flex items-center gap-2">
                      <Briefcase className="w-4 h-4 text-slate-400" />
                      <span>{job.title}</span>
                    </h3>
                  </div>
                  {job.is_system_role === 0 && job.created_by_user_id === user.id && (
                    <button
                      type="button"
                      onClick={() => onDeleteJob(job.id)}
                      className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50"
                      title="Delete custom job"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="mt-2 text-xs text-slate-600 leading-relaxed">{job.description}</p>
                <div className="mt-3 text-xs text-slate-700">
                  <strong className="text-slate-900">Technical:</strong> {job.required_technical_skills.join(', ')}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // SHORTLISTED CANDIDATES
  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-slate-200">
        <h1 className="font-display text-2xl font-bold text-slate-900">Shortlisted Candidates</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage candidate evaluation stages and review notes across your active requisitions.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {shortlist.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No candidates shortlisted yet. Use the Candidate Matcher to rank and shortlist applicants.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Candidate</th>
                  <th className="py-3 px-4">Target Job Role</th>
                  <th className="py-3 px-4 text-right">Match Score</th>
                  <th className="py-3 px-4">Stage</th>
                  <th className="py-3 px-4">Notes</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shortlist.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-6">
                      <div className="font-medium text-slate-900">{row.candidate_name}</div>
                      <div className="text-xs text-slate-500">{row.filename}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{row.job_title}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-blue-600">
                      {row.match_score}%
                    </td>
                    <td className="py-3 px-4">
                      <select
                        aria-label="Candidate review stage"
                        value={row.status}
                        onChange={(e) =>
                          onUpdateShortlist(
                            row.id,
                            e.target.value as 'shortlisted' | 'reviewed' | 'interview'
                          )
                        }
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800"
                      >
                        <option value="shortlisted">Shortlisted</option>
                        <option value="reviewed">Reviewed</option>
                        <option value="interview">Interview</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-xs truncate">{row.notes || '—'}</td>
                    <td className="py-3 px-6 text-right space-x-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onDownloadCandidateReport(row.resume_id, row.filename)}
                        className="text-xs font-medium text-blue-600 hover:text-blue-700"
                      >
                        PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveShortlist(row.id)}
                        className="text-xs font-medium text-red-600 hover:text-red-700"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
