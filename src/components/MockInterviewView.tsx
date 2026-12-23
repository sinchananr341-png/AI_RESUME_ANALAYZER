import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  MessageSquare,
  Play,
  Send,
  Trash2,
  AlertCircle,
  BookOpen,
  Download,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  JobDescription,
  MockInterviewDifficulty,
  MockInterviewSession,
  ResumeRecord,
} from '../types';

const DIFFICULTY_LEVELS: Array<{
  id: MockInterviewDifficulty;
  label: string;
  subtitle: string;
  questionCount: number;
}> = [
  {
    id: 'easy',
    label: 'Level 1: Easy',
    subtitle: 'Core fundamentals, terminology & resume walkthrough',
    questionCount: 5,
  },
  {
    id: 'medium',
    label: 'Level 2: Medium',
    subtitle: 'Applied engineering, API/data design & trade-offs',
    questionCount: 5,
  },
  {
    id: 'hard',
    label: 'Level 3: Hard',
    subtitle: 'Scalability, edge cases, architecture & leadership',
    questionCount: 5,
  },
];

function formatDifficulty(d: string | undefined): string {
  if (d === 'easy') return 'Easy';
  if (d === 'hard') return 'Hard';
  return 'Medium';
}

export function MockInterviewView({
  resumes,
  selectedResume,
  jobs,
  selectedJobId,
  sessions,
  onStartSession,
  onSubmitAnswer,
  onDeleteSession,
  onDownloadQaPdf,
  onNavigate,
}: {
  resumes: ResumeRecord[];
  selectedResume: ResumeRecord | null;
  jobs: JobDescription[];
  selectedJobId: number | null;
  sessions: MockInterviewSession[];
  onStartSession: (
    resumeId: number,
    jobId: number,
    focusMode: string,
    difficulty: MockInterviewDifficulty
  ) => Promise<MockInterviewSession | null>;
  onSubmitAnswer: (sessionId: number, questionIndex: number, answerText: string) => Promise<MockInterviewSession | null>;
  onDeleteSession: (sessionId: number) => Promise<void>;
  onDownloadQaPdf: (sessionId: number, jobTitle: string, difficulty: string) => Promise<void>;
  onNavigate: (tab: string) => void;
}) {
  const [resumeId, setResumeId] = useState<number>(selectedResume?.id ?? resumes[0]?.id ?? 0);
  const [jobId, setJobId] = useState<number>(selectedJobId ?? jobs[0]?.id ?? 0);
  const [focusMode, setFocusMode] = useState<string>('mixed');
  const [difficulty, setDifficulty] = useState<MockInterviewDifficulty>('easy');
  const [activeSessionId, setActiveSessionId] = useState<number | null>(sessions[0]?.id ?? null);
  const [activeQuestionIdx, setActiveQuestionIdx] = useState<number>(0);
  const [answerDraft, setAnswerDraft] = useState<string>('');
  const [starting, setStarting] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [showIdealPreview, setShowIdealPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorAction, setErrorAction] = useState<'start' | 'evaluate' | null>(null);

  useEffect(() => {
    if (selectedResume && !resumeId) setResumeId(selectedResume.id);
  }, [selectedResume, resumeId]);

  useEffect(() => {
    if (selectedJobId) setJobId(selectedJobId);
    else if (jobs[0] && !jobId) setJobId(jobs[0].id);
  }, [selectedJobId, jobs, jobId]);

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? sessions[0] ?? null;
  const activeQuestion = activeSession?.questions[activeQuestionIdx] ?? null;
  const existingEvaluation = activeSession?.answers.find((a) => a.questionIndex === activeQuestionIdx) ?? null;

  useEffect(() => {
    setAnswerDraft(existingEvaluation?.answerText ?? '');
    setShowIdealPreview(false);
  }, [activeSession?.id, activeQuestionIdx, existingEvaluation?.answerText]);

  const isSessionComplete =
    Boolean(activeSession) &&
    activeSession!.questions.length > 0 &&
    activeSession!.answers.length >= activeSession!.questions.length;

  async function triggerStartSession() {
    setError(null);
    setErrorAction(null);
    if (!resumeId || !jobId) {
      setError('Please upload a resume and select a job description first.');
      return;
    }
    setStarting(true);
    try {
      const created = await onStartSession(resumeId, jobId, focusMode, difficulty);
      if (created) {
        setActiveSessionId(created.id);
        setActiveQuestionIdx(0);
        setAnswerDraft('');
        setShowIdealPreview(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start mock interview.');
      setErrorAction('start');
    } finally {
      setStarting(false);
    }
  }

  async function handleStart(e: FormEvent) {
    e.preventDefault();
    await triggerStartSession();
  }

  async function triggerEvaluateAnswer() {
    if (!activeSession || !activeQuestion) return;
    setError(null);
    setErrorAction(null);
    setEvaluating(true);
    try {
      await onSubmitAnswer(activeSession.id, activeQuestion.index, answerDraft);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate answer.');
      setErrorAction('evaluate');
    } finally {
      setEvaluating(false);
    }
  }

  async function handleEvaluate(e: FormEvent) {
    e.preventDefault();
    await triggerEvaluateAnswer();
  }

  async function handleDownloadPdf() {
    if (!activeSession) return;
    setError(null);
    setDownloadingPdf(true);
    try {
      await onDownloadQaPdf(
        activeSession.id,
        activeSession.job_title,
        activeSession.difficulty || 'medium'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download Q&A PDF.');
    } finally {
      setDownloadingPdf(false);
    }
  }

  if (resumes.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
        <MessageSquare className="w-10 h-10 text-slate-400 mx-auto" />
        <h2 className="mt-4 font-display text-lg font-semibold text-slate-900">
          Upload Your Resume &amp; Job Description First
        </h2>
        <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">
          The AI Mock Interview has 3 levels (Easy, Medium, Hard — 5 questions each) generated directly from your uploaded PDF resume and target job description.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
          >
            Upload Resume &amp; JD
          </button>
          <button
            type="button"
            onClick={() => onNavigate('matching')}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800"
          >
            Job Matching
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="pb-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">AI Mock Interview</h1>
          <p className="mt-1 text-sm text-slate-600">
            Practice across 3 difficulty levels (Easy, Medium, Hard) with 5 tailored questions per level, rubric scoring, and downloadable Q&amp;A answer guides.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('upload')}
          className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
        >
          Upload another Resume or JD →
        </button>
      </div>

      {/* 3-Level Selector & Configuration */}
      <form onSubmit={handleStart} className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div>
          <div className="text-xs font-medium text-slate-700 mb-2">
            Select Interview Difficulty Level (5 Questions per Level)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {DIFFICULTY_LEVELS.map((lvl) => {
              const selected = difficulty === lvl.id;
              const levelSessions = sessions.filter((s) => (s.difficulty || 'medium') === lvl.id);
              const bestScore = levelSessions.reduce<number | null>(
                (best, s) => (s.overall_score !== null && (best === null || s.overall_score > best) ? s.overall_score : best),
                null
              );
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setDifficulty(lvl.id)}
                  className={`rounded-lg border p-4 text-left transition-colors ${
                    selected
                      ? 'border-blue-600 bg-blue-50/50'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-slate-900">
                      {lvl.label}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-slate-500">
                      {lvl.questionCount} Qs
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{lvl.subtitle}</p>
                  <div className="mt-2 text-xs text-slate-500 tabular-nums">
                    {levelSessions.length > 0
                      ? `${levelSessions.length} session${levelSessions.length > 1 ? 's' : ''}${
                          bestScore !== null ? ` · Best ${bestScore}/10` : ''
                        }`
                      : 'Not attempted yet'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end pt-2 border-t border-slate-100">
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-700 mb-1">Uploaded Resume</label>
            <select
              value={resumeId}
              onChange={(e) => setResumeId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.filename}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Target / Uploaded Job Description
            </label>
            <select
              value={jobId}
              onChange={(e) => setJobId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title} ({j.company})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Interview Focus</label>
            <select
              value={focusMode}
              onChange={(e) => setFocusMode(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="mixed">Mixed (Tech + STAR)</option>
              <option value="technical">Technical Deep-Dive</option>
              <option value="behavioral">Behavioral / Projects</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={starting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
            >
              <Play className="w-4 h-4" />
              <span>{starting ? 'Generating...' : `Start ${formatDifficulty(difficulty)}`}</span>
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {errorAction && (
              <button
                type="button"
                disabled={starting || evaluating}
                onClick={() => {
                  if (errorAction === 'start') void triggerStartSession();
                  else void triggerEvaluateAnswer();
                }}
                className="rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-800 hover:bg-red-100 whitespace-nowrap"
              >
                {starting || evaluating ? 'Retrying...' : 'Try Again'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setError(null);
                setErrorAction(null);
              }}
              className="text-xs font-medium text-red-700 hover:underline whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Active Interview Studio + Session History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Session History Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Interview Sessions ({sessions.length})
              </h2>
            </div>

            {sessions.length === 0 ? (
              <div className="p-6 text-sm text-slate-500 text-center">
                No mock interviews started yet. Choose Easy, Medium, or Hard above and start a 5-question session.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {sessions.map((sess) => {
                  const isCurrent = activeSession?.id === sess.id;
                  return (
                    <div
                      key={sess.id}
                      className={`p-4 flex items-start justify-between gap-2 ${
                        isCurrent ? 'bg-slate-50' : 'hover:bg-slate-50/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSessionId(sess.id);
                          setActiveQuestionIdx(0);
                          setError(null);
                        }}
                        className="text-left flex-1 min-w-0"
                      >
                        <div className="text-sm font-medium text-slate-900 truncate">{sess.job_title}</div>
                        <div className="mt-1 text-xs text-slate-500 tabular-nums">
                          {formatDifficulty(sess.difficulty)} Level · {sess.answers.length}/{sess.questions.length} answered
                          {sess.overall_score !== null ? ` · Avg ${sess.overall_score}/10` : ''}
                        </div>
                      </button>
                      <button
                        type="button"
                        title="Delete session"
                        onClick={() => onDeleteSession(sess.id)}
                        className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Active Question & Evaluation Area */}
        <div className="lg:col-span-8">
          {activeSession && activeQuestion ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <div className="text-xs font-medium text-slate-500">
                    {activeSession.job_title} · {formatDifficulty(activeSession.difficulty)} Level · Question{' '}
                    {activeQuestionIdx + 1} of {activeSession.questions.length}
                  </div>
                  <h2 className="mt-0.5 font-display text-lg font-bold text-slate-900">
                    {activeQuestion.category}: {activeQuestion.topic}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  {activeSession.overall_score !== null && (
                    <div className="text-left sm:text-right mr-2">
                      <div className="text-xs text-slate-500">Session Average</div>
                      <div className="font-mono text-xl font-bold tabular-nums text-blue-600">
                        {activeSession.overall_score}/10
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={downloadingPdf}
                    onClick={handleDownloadPdf}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{downloadingPdf ? 'Preparing PDF...' : 'Download Q&A Guide (PDF)'}</span>
                  </button>
                </div>
              </div>

              {isSessionComplete && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-emerald-950">
                      {formatDifficulty(activeSession.difficulty)} Level Completed (5/5 Questions Answered)
                    </div>
                    <p className="text-xs text-emerald-800 mt-0.5">
                      Download the full PDF containing all 5 questions, your answers, scores, and the right way to answer each question.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={downloadingPdf}
                    onClick={handleDownloadPdf}
                    className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Questions &amp; Right Answers</span>
                  </button>
                </div>
              )}

              {/* Question Selector Tabs */}
              <div className="flex flex-wrap gap-2">
                {activeSession.questions.map((q, idx) => {
                  const answered = activeSession.answers.some((a) => a.questionIndex === q.index);
                  const active = idx === activeQuestionIdx;
                  return (
                    <button
                      key={q.index}
                      type="button"
                      onClick={() => setActiveQuestionIdx(idx)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors inline-flex items-center gap-1.5 ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : answered
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span>Q{idx + 1}</span>
                      {answered && <CheckCircle2 className="w-3 h-3" />}
                    </button>
                  );
                })}
              </div>

              {/* Question Prompt */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-5 space-y-2">
                <p className="text-base font-medium text-slate-900 leading-relaxed">
                  {activeQuestion.question}
                </p>
                <p className="text-xs text-slate-500">
                  Interviewer focus: {activeQuestion.interviewerGoal}
                </p>
              </div>

              {/* Candidate Answer Input */}
              <form onSubmit={handleEvaluate} className="space-y-3">
                <label className="block text-xs font-medium text-slate-700">Your Answer</label>
                <textarea
                  rows={5}
                  required
                  value={answerDraft}
                  onChange={(e) => setAnswerDraft(e.target.value)}
                  placeholder="Write your response clearly—include technical specifics, architecture choices, or STAR outcomes..."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {(activeQuestion.idealAnswer || existingEvaluation?.sampleStrongAnswer) ? (
                    <button
                      type="button"
                      onClick={() => setShowIdealPreview((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                      <span>{showIdealPreview ? 'Hide Right Way to Answer' : 'Preview Right Way to Answer'}</span>
                      {showIdealPreview ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  ) : (
                    <span />
                  )}

                  <button
                    type="submit"
                    disabled={evaluating}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {evaluating
                        ? 'Evaluating Answer...'
                        : existingEvaluation
                          ? 'Re-evaluate Answer'
                          : 'Submit & Evaluate Answer'}
                    </span>
                  </button>
                </div>
              </form>

              {showIdealPreview && !existingEvaluation && activeQuestion.idealAnswer && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                    <span>Right Way to Answer</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{activeQuestion.idealAnswer}</p>
                </div>
              )}

              {/* Evaluation Feedback */}
              {existingEvaluation && (
                <div className="pt-5 border-t border-slate-200 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      Interviewer Evaluation
                    </h3>
                    <span className="font-mono text-lg font-bold tabular-nums text-blue-600">
                      Score: {existingEvaluation.score}/10
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-4">
                      <div className="text-xs font-semibold text-emerald-800 mb-2">What Went Well</div>
                      <ul className="space-y-1 text-slate-800 text-xs">
                        {existingEvaluation.strengths.map((s, i) => (
                          <li key={i}>• {s}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-4">
                      <div className="text-xs font-semibold text-amber-800 mb-2">How to Strengthen</div>
                      <ul className="space-y-1 text-slate-800 text-xs">
                        {existingEvaluation.improvements.map((imp, i) => (
                          <li key={i}>• {imp}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <div className="text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                      <span>Right Way to Answer</span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {existingEvaluation.sampleStrongAnswer || activeQuestion.idealAnswer}
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              Select <strong>Easy</strong>, <strong>Medium</strong>, or <strong>Hard</strong> above, choose your resume and job description, and click <strong>Start</strong> to begin your 5-question interview.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
