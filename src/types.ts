export interface UserAccount {
  id: number;
  email: string;
  username: string;
  role: 'candidate' | 'recruiter';
  full_name: string;
  is_demo: number;
}

export interface CandidateProfile {
  phone: string;
  headline: string;
  location: string;
  degree: string;
  experience_years: number;
  share_with_recruiters: number;
  updated_at?: string;
}

export interface RecruiterProfile {
  company_name: string;
  designation: string;
  industry: string;
  website: string;
  updated_at?: string;
}

export interface ExtractedSkillItem {
  skill_name: string;
  skill_type: 'technical' | 'soft';
  confidence: number;
}

export interface ResumeAnalysisData {
  id: number;
  quality_score: number;
  completeness_score: number;
  technical_score: number;
  soft_skill_score: number;
  project_score: number;
  experience_score: number;
  education_score: number;
  certifications_score: number;
  strengths: string[];
  missing_info: string[];
  suggestions: string[];
  keywords: Array<{ term: string; count: number }>;
  analyzed_at: string;
}

export interface CareerPredictionData {
  id: number;
  predicted_role: string;
  confidence: number;
  model_used: string;
  top_three: Array<{ role: string; probability: number }>;
  supporting_skills: string[];
  dt_prediction: string;
  ann_prediction: string;
  created_at: string;
}

export interface ResumeRecord {
  id: number;
  user_id: number;
  filename: string;
  file_size: number;
  extracted_text: string;
  word_count: number;
  candidate_name: string | null;
  email: string | null;
  phone: string | null;
  education: string[];
  projects: string[];
  certifications: string[];
  experience: string[];
  uploaded_at: string;
  technical_skills: string[];
  soft_skills: string[];
  skills: ExtractedSkillItem[];
  analysis: ResumeAnalysisData | null;
  prediction: CareerPredictionData | null;
}

export interface JobDescription {
  id: number;
  created_by_user_id: number | null;
  title: string;
  company: string;
  category: string;
  experience_level: string;
  description: string;
  required_technical_skills: string[];
  required_soft_skills: string[];
  is_system_role: number;
  created_at: string;
}

export interface JobMatchComparison {
  jobId: number;
  jobTitle: string;
  company: string;
  category: string;
  tfidfCosinePct: number;
  skillMatchPct: number;
  compatibilityPct: number;
  matchedSkills: string[];
  missingTechnicalSkills: string[];
  missingSoftSkills: string[];
  prioritySkills: string[];
  coveragePct: number;
}

export interface ModelEvaluationMetrics {
  datasetName: string;
  isSynthetic: boolean;
  totalSamples: number;
  trainSamples: number;
  testSamples: number;
  splitRatio: string;
  limitationNote: string;
  decisionTree: {
    accuracy: number;
    precision: number;
    recall: number;
    f1Score: number;
  };
  ann: {
    architecture: string;
    epochs: number;
    finalTrainLoss: number;
    accuracy: number;
    precision: number;
    recall: number;
    f1Score: number;
  };
  perClassMetrics: Array<{
    category: string;
    annPrecision: number;
    annRecall: number;
    annF1: number;
    dtF1: number;
    support: number;
  }>;
  trainedAt: string;
}

export interface LearningResourceLink {
  title: string;
  platform: string;
  url: string;
  kind: 'read' | 'video';
}

export interface RoadmapMilestone {
  id: string;
  skill: string;
  task: string;
  resourceTitle: string;
  resourceType: string;
  estimatedHours: number;
  readingLinks?: LearningResourceLink[];
  videoLinks?: LearningResourceLink[];
}

export interface RoadmapStage {
  stageNumber: number;
  title: string;
  focusSummary: string;
  milestones: RoadmapMilestone[];
}

export interface LearningRoadmapRecord {
  id: number;
  resume_id: number | null;
  target_role: string;
  stages: RoadmapStage[];
  completed_milestones: string[];
  created_at: string;
  updated_at: string;
}

export interface DashboardResponse {
  totalResumesAnalyzed: number;
  latestScore: number | null;
  matchingRolesCount: number;
  latestResume: ResumeRecord | null;
  topMatches: JobMatchComparison[];
  analysisHistory: Array<{
    id: number;
    resume_id: number;
    filename: string;
    quality_score: number;
    completeness_score: number;
    technical_score: number;
    analyzed_at: string;
    predicted_role: string | null;
    confidence: number | null;
  }>;
  totalJobRoles: number;
}

export interface SharedCandidateMatch {
  user_id: number;
  full_name: string;
  headline: string;
  location: string;
  degree: string;
  experience_years: number;
  resume_id: number;
  filename: string;
  quality_score: number;
  predicted_role: string;
  technical_skills: string[];
  soft_skills: string[];
  education: string[];
  projects: string[];
  experience: string[];
  match: JobMatchComparison | null;
}

export interface ShortlistedCandidateRow {
  id: number;
  recruiter_id: number;
  candidate_user_id: number;
  resume_id: number;
  job_id: number;
  match_score: number;
  notes: string;
  status: 'shortlisted' | 'reviewed' | 'interview';
  created_at: string;
  candidate_name: string;
  filename: string;
  job_title: string;
  company: string;
}

export type MockInterviewDifficulty = 'easy' | 'medium' | 'hard';

export interface MockInterviewQuestion {
  index: number;
  category: 'Technical' | 'Project' | 'Skill Gap' | 'Behavioral';
  topic: string;
  question: string;
  interviewerGoal: string;
  idealAnswer?: string;
}

export interface MockInterviewAnswerEvaluation {
  questionIndex: number;
  answerText: string;
  score: number;
  strengths: string[];
  improvements: string[];
  sampleStrongAnswer: string;
  evaluatedAt: string;
}

export interface MockInterviewSession {
  id: number;
  resume_id: number;
  job_id: number;
  job_title: string;
  focus_mode: string;
  difficulty: MockInterviewDifficulty;
  questions: MockInterviewQuestion[];
  answers: MockInterviewAnswerEvaluation[];
  overall_score: number | null;
  created_at: string;
  updated_at: string;
}

