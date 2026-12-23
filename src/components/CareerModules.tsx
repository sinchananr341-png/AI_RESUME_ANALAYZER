import { useState, type FormEvent } from 'react';
import {
  Award,
  CheckSquare,
  Square,
  RefreshCw,
  Download,
  AlertTriangle,
  BookOpen,
  ShieldCheck,
  ExternalLink,
  PlayCircle,
} from 'lucide-react';
import {
  ModelComparisonBarChart,
  SkillCoverageDoughnutChart,
} from './Charts';
import type {
  CandidateProfile,
  JobDescription,
  JobMatchComparison,
  LearningRoadmapRecord,
  ModelEvaluationMetrics,
  RecruiterProfile,
  ResumeRecord,
  UserAccount,
} from '../types';

// 5. AI CAREER PREDICTION MODULE
export function CareerRecommendationsView({
  resumes,
  selectedResume,
  onSelectResume,
  evaluation,
  onRetrainModels,
  retraining,
}: {
  resumes: ResumeRecord[];
  selectedResume: ResumeRecord | null;
  onSelectResume: (id: number) => void;
  evaluation: ModelEvaluationMetrics | null;
  onRetrainModels: () => Promise<void>;
  retraining: boolean;
}) {
  const prediction = selectedResume?.prediction ?? null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">AI Career Recommendations</h1>
          <p className="mt-1 text-sm text-slate-600">
            Dual-model career classification using a trained Multi-Layer Perceptron (ANN) and CART Decision Tree.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {resumes.length > 0 && selectedResume && (
            <select
              aria-label="Select resume for career prediction"
              value={selectedResume.id}
              onChange={(e) => onSelectResume(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.filename}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            disabled={retraining}
            onClick={onRetrainModels}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${retraining ? 'animate-spin' : ''}`} />
            <span>{retraining ? 'Training Models...' : 'Retrain ML Models'}</span>
          </button>
        </div>
      </div>

      {/* Candidate Prediction Result */}
      {prediction ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <div>
              <div className="text-xs font-medium text-slate-500">Primary ANN Prediction</div>
              <div className="mt-1 font-display text-2xl font-bold text-slate-900">
                {prediction.predicted_role}
              </div>
              <div className="mt-2 font-mono text-sm text-blue-600 font-semibold tabular-nums">
                Prediction Confidence: {prediction.confidence}%
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <div className="text-xs font-medium text-slate-500 mb-1">Decision Tree Baseline Comparison</div>
              <div className="text-sm font-medium text-slate-800">{prediction.dt_prediction}</div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <div className="text-xs font-medium text-slate-500 mb-2">
                Supporting Skills Extracted from Resume
              </div>
              <div className="text-sm text-slate-700 leading-relaxed">
                {prediction.supporting_skills.length > 0
                  ? prediction.supporting_skills.join(' · ')
                  : 'General skill & education profile features'}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
              Top 3 Recommended Career Categories (ANN Softmax Output)
            </h2>
            <div className="space-y-4">
              {prediction.top_three.map((item, idx) => (
                <div key={item.role} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-900">
                      0{idx + 1}. {item.role}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900">
                      {item.probability}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${idx === 0 ? 'bg-blue-600' : 'bg-slate-700'}`}
                      style={{ width: `${item.probability}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          Upload a PDF resume to generate ANN and Decision Tree career predictions.
        </div>
      )}

      {/* Real Model Evaluation Metrics + Synthetic Data Transparency */}
      {evaluation && (
        <div className="space-y-6">
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-950 leading-relaxed">
              <strong>Synthetic Training Data &amp; Limitations Disclosure:</strong> {evaluation.limitationNote}{' '}
              ({evaluation.totalSamples} synthetic profiles · {evaluation.splitRatio} · {evaluation.ann.architecture}, {evaluation.ann.epochs} epochs, final loss{' '}
              <span className="font-mono">{evaluation.ann.finalTrainLoss}</span>).
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
                Test-Set Benchmark: ANN vs Decision Tree
              </h2>
              <ModelComparisonBarChart evaluation={evaluation} />
            </div>

            <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
                Held-Out Test Metrics ({evaluation.testSamples} Test Samples)
              </h2>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                    <th className="py-2 font-medium">Model</th>
                    <th className="py-2 font-medium text-right">Accuracy</th>
                    <th className="py-2 font-medium text-right">Precision</th>
                    <th className="py-2 font-medium text-right">Recall</th>
                    <th className="py-2 font-medium text-right">F1-Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-3 font-medium text-slate-900">Artificial Neural Network (ANN)</td>
                    <td className="py-3 text-right font-mono tabular-nums">{evaluation.ann.accuracy}%</td>
                    <td className="py-3 text-right font-mono tabular-nums">{evaluation.ann.precision}%</td>
                    <td className="py-3 text-right font-mono tabular-nums">{evaluation.ann.recall}%</td>
                    <td className="py-3 text-right font-mono font-semibold tabular-nums text-blue-600">
                      {evaluation.ann.f1Score}%
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 font-medium text-slate-900">Decision Tree Classifier (CART)</td>
                    <td className="py-3 text-right font-mono tabular-nums">{evaluation.decisionTree.accuracy}%</td>
                    <td className="py-3 text-right font-mono tabular-nums">{evaluation.decisionTree.precision}%</td>
                    <td className="py-3 text-right font-mono tabular-nums">{evaluation.decisionTree.recall}%</td>
                    <td className="py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {evaluation.decisionTree.f1Score}%
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="mt-5 pt-4 border-t border-slate-100">
                <div className="text-xs font-medium text-slate-500 mb-2">Per-Category Test F1-Scores</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
                  {evaluation.perClassMetrics.map((m) => (
                    <div key={m.category} className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-700 truncate">{m.category}</span>
                      <span className="font-mono tabular-nums text-slate-900">
                        ANN {m.annF1}% · DT {m.dtF1}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// 6. SKILL GAP ANALYSIS MODULE
export function SkillGapView({
  resumes,
  selectedResume,
  onSelectResume,
  jobs,
  selectedMatch,
  onRunMatch,
  onGenerateRoadmap,
}: {
  resumes: ResumeRecord[];
  selectedResume: ResumeRecord | null;
  onSelectResume: (id: number) => void;
  jobs: JobDescription[];
  selectedMatch: JobMatchComparison | null;
  onRunMatch: (resumeId: number, jobId: number) => Promise<void>;
  onGenerateRoadmap: (roleTitle: string) => Promise<void>;
}) {
  if (!selectedResume || !selectedMatch) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Upload and select a resume to run Skill Gap Analysis against a target role.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Skill Gap Analysis</h1>
          <p className="mt-1 text-sm text-slate-600">
            Compare your verified resume skills against target role requirements and identify priority gaps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Select resume"
            value={selectedResume.id}
            onChange={(e) => {
              const id = Number(e.target.value);
              onSelectResume(id);
              onRunMatch(id, selectedMatch.jobId);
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
            aria-label="Target career role"
            value={selectedMatch.jobId}
            onChange={(e) => onRunMatch(selectedResume.id, Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onGenerateRoadmap(selectedMatch.jobTitle)}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4" />
            <span>Generate Roadmap</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Skill Coverage for {selectedMatch.jobTitle}
            </h2>
            <span className="font-mono text-lg font-bold tabular-nums text-blue-600">
              {selectedMatch.coveragePct}%
            </span>
          </div>
          <SkillCoverageDoughnutChart
            matchedCount={selectedMatch.matchedSkills.length}
            missingTechCount={selectedMatch.missingTechnicalSkills.length}
            missingSoftCount={selectedMatch.missingSoftSkills.length}
          />
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-6">
          <div>
            <h3 className="text-xs font-semibold text-slate-500 mb-2">
              Priority Technical Skills to Learn Next
            </h3>
            {selectedMatch.prioritySkills.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {selectedMatch.prioritySkills.map((skill, idx) => (
                  <div
                    key={skill}
                    className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs font-medium text-blue-950"
                  >
                    <span className="font-mono text-blue-600 mr-1.5">P{idx + 1}</span>
                    {skill}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-emerald-700">Zero priority technical skill gaps detected for this role.</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-4 border-t border-slate-100 text-sm">
            <div>
              <div className="text-xs font-medium text-emerald-700 mb-2">
                Already Possessed ({selectedMatch.matchedSkills.length})
              </div>
              <ul className="space-y-1 text-slate-800">
                {selectedMatch.matchedSkills.map((s) => (
                  <li key={s}>• {s}</li>
                ))}
              </ul>
            </div>

            <div>
              <div className="text-xs font-medium text-red-700 mb-2">
                Missing Technical ({selectedMatch.missingTechnicalSkills.length})
              </div>
              <ul className="space-y-1 text-slate-700">
                {selectedMatch.missingTechnicalSkills.length > 0 ? (
                  selectedMatch.missingTechnicalSkills.map((s) => <li key={s}>• {s}</li>)
                ) : (
                  <li className="text-slate-400">None</li>
                )}
              </ul>
            </div>

            <div>
              <div className="text-xs font-medium text-amber-700 mb-2">
                Missing Soft Skills ({selectedMatch.missingSoftSkills.length})
              </div>
              <ul className="space-y-1 text-slate-700">
                {selectedMatch.missingSoftSkills.length > 0 ? (
                  selectedMatch.missingSoftSkills.map((s) => <li key={s}>• {s}</li>)
                ) : (
                  <li className="text-slate-400">None</li>
                )}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// 7. PERSONALIZED LEARNING ROADMAP MODULE
export function LearningRoadmapView({
  jobs,
  roadmaps,
  selectedResume,
  onGenerateRoadmap,
  onToggleMilestone,
}: {
  jobs: JobDescription[];
  roadmaps: LearningRoadmapRecord[];
  selectedResume: ResumeRecord | null;
  onGenerateRoadmap: (targetRole: string) => Promise<void>;
  onToggleMilestone: (roadmapId: number, milestoneId: string) => Promise<void>;
}) {
  const [targetRole, setTargetRole] = useState<string>(
    roadmaps[0]?.target_role ?? selectedResume?.prediction?.predicted_role ?? 'Python Developer'
  );
  const [generating, setGenerating] = useState(false);
  const [resourceFilter, setResourceFilter] = useState<'all' | 'read' | 'video'>('all');

  const activeRoadmap =
    roadmaps.find((r) => r.target_role === targetRole) ?? roadmaps[0] ?? null;

  const totalMilestones = activeRoadmap
    ? activeRoadmap.stages.reduce((acc, s) => acc + s.milestones.length, 0)
    : 0;
  const completedCount = activeRoadmap ? activeRoadmap.completed_milestones.length : 0;
  const progressPct = totalMilestones > 0 ? Math.round((completedCount / totalMilestones) * 100) : 0;

  async function handleBuild() {
    setGenerating(true);
    try {
      await onGenerateRoadmap(targetRole);
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Personalized Learning Roadmap</h1>
          <p className="mt-1 text-sm text-slate-600">
            Four-stage study plan with curated reading sources and multi-platform video tutorials for every missing skill.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Target role for roadmap"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            {jobs.map((j) => (
              <option key={j.id} value={j.title}>
                {j.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={generating}
            onClick={handleBuild}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
          >
            {generating ? 'Building Roadmap...' : 'Build / Refresh Roadmap'}
          </button>
        </div>
      </div>

      {activeRoadmap ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-slate-500">Active Target Track</div>
              <h2 className="font-display text-xl font-bold text-slate-900">{activeRoadmap.target_role}</h2>
            </div>

            {/* Segmented Resource Type Filter */}
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto">
              {(
                [
                  { id: 'all', label: 'All Materials' },
                  { id: 'read', label: 'Reading Sources' },
                  { id: 'video', label: 'Video Platforms' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setResourceFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    resourceFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="w-full lg:w-64">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-600">Milestone Completion</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {completedCount}/{totalMilestones} ({progressPct}%)
                </span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-blue-600 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {activeRoadmap.stages.map((stage) => (
              <div key={stage.stageNumber} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                <div>
                  <div className="font-mono text-xs font-medium text-blue-600">Stage 0{stage.stageNumber}</div>
                  <h3 className="mt-0.5 font-display text-base font-semibold text-slate-900">{stage.title}</h3>
                  <p className="mt-1 text-xs text-slate-500">{stage.focusSummary}</p>
                </div>

                <div className="divide-y divide-slate-100 pt-2">
                  {stage.milestones.map((ms) => {
                    const checked = activeRoadmap.completed_milestones.includes(ms.id);
                    const readingLinks = ms.readingLinks ?? [];
                    const videoLinks = ms.videoLinks ?? [];
                    const showRead = (resourceFilter === 'all' || resourceFilter === 'read') && readingLinks.length > 0;
                    const showVideo = (resourceFilter === 'all' || resourceFilter === 'video') && videoLinks.length > 0;

                    return (
                      <div key={ms.id} className="py-4 space-y-3">
                        <button
                          type="button"
                          onClick={() => onToggleMilestone(activeRoadmap.id, ms.id)}
                          className="w-full flex items-start gap-3 text-left hover:bg-slate-50/80 rounded-md p-1 -m-1 transition-colors"
                        >
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className={`text-sm font-medium ${checked ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                              {ms.task}
                            </div>
                            <div className="mt-1 text-xs text-slate-500">
                              {ms.resourceTitle} · {ms.resourceType} ·{' '}
                              <span className="font-mono tabular-nums">{ms.estimatedHours}h</span>
                            </div>
                          </div>
                        </button>

                        {(showRead || showVideo) && (
                          <div className="pl-7 space-y-2.5">
                            {showRead && (
                              <div>
                                <div className="text-xs font-medium text-slate-700 flex items-center gap-1.5 mb-1">
                                  <BookOpen className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                  <span>Sources to Read</span>
                                </div>
                                <div className="space-y-1">
                                  {readingLinks.map((link) => (
                                    <a
                                      key={link.url + link.platform}
                                      href={link.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs text-slate-800 hover:border-blue-300 hover:bg-blue-50/40 transition-colors"
                                    >
                                      <span className="truncate">
                                        <span className="font-medium text-slate-900">{link.platform}:</span> {link.title}
                                      </span>
                                      <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                                    </a>
                                  ))}
                                </div>
                              </div>
                            )}

                            {showVideo && (
                              <div>
                                <div className="text-xs font-medium text-slate-700 flex items-center gap-1.5 mb-1">
                                  <PlayCircle className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                  <span>Watch Video Tutorials Across Platforms</span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                  {videoLinks.map((vid) => (
                                    <a
                                      key={vid.url + vid.platform}
                                      href={vid.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 hover:border-blue-300 hover:bg-blue-50/40 transition-colors"
                                    >
                                      <span className="truncate">
                                        <span className="font-medium text-blue-700">{vid.platform}</span>
                                        <span className="text-slate-500"> · {ms.skill}</span>
                                      </span>
                                      <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                                    </a>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <Award className="w-10 h-10 text-slate-400 mx-auto" />
          <h2 className="mt-3 font-display text-base font-semibold text-slate-900">No Roadmap Generated Yet</h2>
          <p className="mt-1 text-sm text-slate-600">Select a target role above and click Build / Refresh Roadmap.</p>
        </div>
      )}
    </div>
  );
}

// 8. ANALYSIS HISTORY MODULE
export function AnalysisHistoryView({
  resumes,
  onOpenAnalysis,
  onDownloadReport,
}: {
  resumes: ResumeRecord[];
  onOpenAnalysis: (resumeId: number) => void;
  onDownloadReport: (resumeId: number, filename: string) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-slate-200">
        <h1 className="font-display text-2xl font-bold text-slate-900">Analysis History</h1>
        <p className="mt-1 text-sm text-slate-600">
          Private ledger of all resumes you have uploaded and analyzed in CareerAI.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {resumes.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No resume analyses recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Resume File</th>
                  <th className="py-3 px-4">Predicted Role</th>
                  <th className="py-3 px-4 text-right">Quality Score</th>
                  <th className="py-3 px-4 text-right">Skills</th>
                  <th className="py-3 px-4">Uploaded</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {resumes.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="py-3 px-6 font-medium text-slate-900">{r.filename}</td>
                    <td className="py-3 px-4 text-slate-700">
                      {r.prediction ? `${r.prediction.predicted_role} (${r.prediction.confidence}%)` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {r.analysis?.quality_score ?? '—'}/100
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {r.technical_skills.length + r.soft_skills.length}
                    </td>
                    <td className="py-3 px-4 text-slate-500 text-xs">{r.uploaded_at.slice(0, 10)}</td>
                    <td className="py-3 px-6 text-right space-x-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenAnalysis(r.id)}
                        className="text-xs font-medium text-blue-600 hover:text-blue-700"
                      >
                        Inspect
                      </button>
                      <button
                        type="button"
                        onClick={() => onDownloadReport(r.id, r.filename)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>PDF</span>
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

// 9. USER PROFILE & PRIVACY CONSENT
export function ProfileView({
  user,
  profile,
  onSaveProfile,
}: {
  user: UserAccount;
  profile: CandidateProfile | RecruiterProfile | null;
  onSaveProfile: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const isRecruiter = user.role === 'recruiter';
  const cand = !isRecruiter ? (profile as CandidateProfile | null) : null;
  const rec = isRecruiter ? (profile as RecruiterProfile | null) : null;

  const [fullName, setFullName] = useState(user.full_name);
  const [phone, setPhone] = useState(cand?.phone ?? '');
  const [headline, setHeadline] = useState(cand?.headline ?? '');
  const [location, setLocation] = useState(cand?.location ?? '');
  const [degree, setDegree] = useState(cand?.degree ?? '');
  const [experienceYears, setExperienceYears] = useState(String(cand?.experience_years ?? 0));
  const [shareWithRecruiters, setShareWithRecruiters] = useState(Boolean(cand?.share_with_recruiters));

  const [companyName, setCompanyName] = useState(rec?.company_name ?? '');
  const [designation, setDesignation] = useState(rec?.designation ?? '');
  const [industry, setIndustry] = useState(rec?.industry ?? '');
  const [website, setWebsite] = useState(rec?.website ?? '');

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      if (isRecruiter) {
        await onSaveProfile({
          full_name: fullName,
          company_name: companyName,
          designation,
          industry,
          website,
        });
      } else {
        await onSaveProfile({
          full_name: fullName,
          phone,
          headline,
          location,
          degree,
          experience_years: Number(experienceYears),
          share_with_recruiters: shareWithRecruiters,
        });
      }
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="pb-5 border-b border-slate-200">
        <h1 className="font-display text-2xl font-bold text-slate-900">Account Profile</h1>
        <p className="mt-1 text-sm text-slate-600">
          {user.email} · @{user.username} · Role: {isRecruiter ? 'Recruiter' : 'Candidate'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
          />
        </div>

        {isRecruiter ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Company Name</label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Designation</label>
              <input
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Industry</label>
              <input
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Website</label>
              <input
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
              />
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Headline</label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="MCA Candidate · Python Developer"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Degree / Qualification</label>
                <input
                  type="text"
                  value={degree}
                  onChange={(e) => setDegree(e.target.value)}
                  placeholder="Master of Computer Applications (MCA)"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Location</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Bengaluru, India"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Experience (Years)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="50"
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shareWithRecruiters}
                  onChange={(e) => setShareWithRecruiters(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <div>
                  <div className="text-sm font-medium text-slate-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-blue-600" />
                    <span>Share my latest resume profile with Recruiters</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Recruiters can only discover and match your profile if this opt-in permission is enabled.
                  </p>
                </div>
              </label>
            </div>
          </>
        )}

        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
          {savedNotice ? (
            <span className="text-xs font-medium text-emerald-700">Profile saved successfully.</span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
