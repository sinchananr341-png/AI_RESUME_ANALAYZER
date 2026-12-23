import { GoogleGenAI } from '@google/genai';
import { SKILL_TAXONOMY } from './resumeParser.ts';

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
  score: number; // 0 to 10
  strengths: string[];
  improvements: string[];
  sampleStrongAnswer: string;
  evaluatedAt: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets (or .env locally) to run the AI Mock Interview.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function formatGeminiError(err: unknown): Error {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('PERMISSION_DENIED') || msg.includes('403') || msg.includes('API_KEY_INVALID') || msg.includes('400')) {
    return new Error('Gemini API key is invalid or unauthorized. Please verify GEMINI_API_KEY in Settings > Secrets.');
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return new Error('Gemini API rate limit reached. Please try again shortly or check your quota in Settings > Secrets.');
  }
  return new Error(`AI Mock Interview service error: ${msg}`);
}

const INTERVIEW_MODELS: Array<{ model: string; thinkingLevel: 'low' | 'minimal' }> = [
  { model: 'gemini-helium', thinkingLevel: 'low' },
  { model: 'gemini-3.5-flash-lite', thinkingLevel: 'minimal' },
  { model: 'gemini-4-hydrogen', thinkingLevel: 'low' },
];

function isTransientAvailabilityError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT')
  );
}

async function runInteractionWithFallback<T>(
  runner: (cfg: { model: string; thinkingLevel: 'low' | 'minimal' }) => Promise<T>
): Promise<T> {
  let lastErr: unknown;
  for (const cfg of INTERVIEW_MODELS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        return await runner(cfg);
      } catch (err) {
        lastErr = err;
        if (!isTransientAvailabilityError(err)) {
          throw err;
        }
        await new Promise((r) => setTimeout(r, 700 * attempt));
      }
    }
  }
  throw lastErr;
}

export function extractSkillsFromJobDescriptionText(text: string): {
  technicalSkills: string[];
  softSkills: string[];
} {
  const lower = text.toLowerCase();
  const technicalSkills: string[] = [];
  const softSkills: string[] = [];

  for (const def of SKILL_TAXONOMY) {
    const matched = def.aliases.some((alias) => {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const needsSpecial = alias === 'c++' || alias === 'c#' || alias === '.net';
      const re = needsSpecial
        ? new RegExp(`(?:^|[\\s,/|;(])${escaped}(?=$|[\\s,/|;.)])`, 'i')
        : new RegExp(`\\b${escaped}\\b`, 'i');
      return re.test(lower);
    });
    if (matched) {
      if (def.type === 'technical') technicalSkills.push(def.canonical);
      else softSkills.push(def.canonical);
    }
  }

  return {
    technicalSkills,
    softSkills: softSkills.length > 0 ? softSkills : ['Communication', 'Problem Solving'],
  };
}

export async function generateMockInterviewQuestions(params: {
  resumeFilename: string;
  candidateSkills: string[];
  candidateProjects: string[];
  candidateExperience: string[];
  jobTitle: string;
  jobDescription: string;
  requiredSkills: string[];
  missingSkills: string[];
  focusMode: string;
  difficulty: MockInterviewDifficulty;
}): Promise<MockInterviewQuestion[]> {
  const ai = getGeminiClient();

  const focusGuidance =
    params.focusMode === 'technical'
      ? 'Focus heavily on technical depth, system architecture, coding concepts, and missing skills.'
      : params.focusMode === 'behavioral'
        ? 'Focus primarily on behavioral STAR scenarios, teamwork, ownership, and project trade-offs.'
        : 'Balance technical questions, candidate project deep-dives, skill-gap checks, and behavioral STAR questions.';

  const difficultyGuidance =
    params.difficulty === 'easy'
      ? 'EASY LEVEL (Foundational): Ask clear entry-level and conceptual questions testing core fundamentals, basic syntax/workflows, simple resume project explanations, and introductory role concepts.'
      : params.difficulty === 'hard'
        ? 'HARD LEVEL (Senior / Advanced): Ask challenging production-grade questions covering scalability bottlenecks, architecture & trade-offs, debugging complex edge cases, performance optimization, security, and high-stakes technical leadership scenarios.'
        : 'MEDIUM LEVEL (Applied / Practical): Ask realistic mid-level practitioner questions covering real-world implementation, API/database design, debugging trade-offs, and applied project execution.';

  const prompt = `Generate exactly 5 realistic, tailored job interview questions for this candidate applying to the role below.

Difficulty Tier: ${params.difficulty.toUpperCase()}
${difficultyGuidance}

Target Job Title: ${params.jobTitle}
Job Description:
${params.jobDescription.slice(0, 1800)}

Required Job Skills: ${params.requiredSkills.join(', ') || 'General engineering'}
Candidate Missing Skills: ${params.missingSkills.join(', ') || 'None'}

Candidate Resume (${params.resumeFilename}):
- Extracted Skills: ${params.candidateSkills.join(', ') || 'Not listed'}
- Projects: ${params.candidateProjects.slice(0, 4).join(' | ') || 'Not provided'}
- Experience: ${params.candidateExperience.slice(0, 4).join(' | ') || 'Not provided'}

Interview Focus: ${focusGuidance}

For each of the 5 questions, include:
- index (0..4)
- category ('Technical' | 'Project' | 'Skill Gap' | 'Behavioral')
- topic (concise skill/area label)
- question (clear, realistic prompt calibrated strictly to ${params.difficulty.toUpperCase()} level)
- interviewerGoal (what strong candidates demonstrate)
- idealAnswer (the right way to answer: a structured, concrete 3-5 sentence model response tailored to this candidate's background and the job requirements)`;

  try {
    const interaction = await runInteractionWithFallback(({ model, thinkingLevel }) =>
      ai.interactions.create({
        model,
        input: prompt,
        system_instruction:
          'You are a senior technical interviewer conducting a structured job interview calibrated strictly to the requested difficulty tier (Easy, Medium, or Hard). Ground every question and ideal answer in the provided resume and job description without inventing fake projects the candidate did not list.',
        generation_config: { thinking_level: thinkingLevel },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    index: { type: 'integer' },
                    category: { type: 'string', enum: ['Technical', 'Project', 'Skill Gap', 'Behavioral'] },
                    topic: { type: 'string' },
                    question: { type: 'string' },
                    interviewerGoal: { type: 'string' },
                    idealAnswer: { type: 'string' },
                  },
                  required: ['index', 'category', 'topic', 'question', 'interviewerGoal', 'idealAnswer'],
                },
              },
            },
            required: ['questions'],
          },
        },
      })
    );

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
      questions?: MockInterviewQuestion[];
    };
    const list = Array.isArray(parsed.questions) ? parsed.questions.slice(0, 5) : [];
    if (list.length === 0) {
      throw new Error('Model returned no interview questions.');
    }
    return list.map((q, idx) => ({
      index: idx,
      category: q.category || 'Technical',
      topic: q.topic || params.jobTitle,
      question: q.question,
      interviewerGoal: q.interviewerGoal,
      idealAnswer: q.idealAnswer || '',
    }));
  } catch (err) {
    throw formatGeminiError(err);
  }
}

export async function evaluateMockInterviewAnswer(params: {
  jobTitle: string;
  jobDescription: string;
  candidateSkills: string[];
  difficulty: MockInterviewDifficulty;
  question: MockInterviewQuestion;
  answerText: string;
}): Promise<Omit<MockInterviewAnswerEvaluation, 'questionIndex' | 'answerText' | 'evaluatedAt'>> {
  const ai = getGeminiClient();

  const prompt = `Evaluate this candidate's interview response fairly and constructively at the ${params.difficulty.toUpperCase()} difficulty level.

Target Role: ${params.jobTitle}
Difficulty Level: ${params.difficulty.toUpperCase()}
Job Description Summary: ${params.jobDescription.slice(0, 900)}
Candidate Listed Skills: ${params.candidateSkills.join(', ') || 'General'}

Interview Question (${params.question.category} - ${params.question.topic}):
${params.question.question}

What the interviewer looks for:
${params.question.interviewerGoal}

Candidate Answer:
${params.answerText.slice(0, 3000)}

Provide:
- score: number 0 to 10 calibrated to ${params.difficulty.toUpperCase()} expectations (vague 1-line answers score 2-4, solid answers score 6-8, thorough concrete answers score 9-10)
- strengths: 2-3 specific positive points
- improvements: 2-3 concrete, actionable improvements
- sampleStrongAnswer: a concise 3-5 sentence example of the right way to answer this question for this role`;

  try {
    const interaction = await runInteractionWithFallback(({ model, thinkingLevel }) =>
      ai.interactions.create({
        model,
        input: prompt,
        system_instruction:
          'You are an objective, encouraging technical hiring panelist giving clear rubric feedback calibrated to the session difficulty tier.',
        generation_config: { thinking_level: thinkingLevel },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              score: { type: 'number' },
              strengths: { type: 'array', items: { type: 'string' } },
              improvements: { type: 'array', items: { type: 'string' } },
              sampleStrongAnswer: { type: 'string' },
            },
            required: ['score', 'strengths', 'improvements', 'sampleStrongAnswer'],
          },
        },
      })
    );

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
      score?: number;
      strengths?: string[];
      improvements?: string[];
      sampleStrongAnswer?: string;
    };

    const score = Math.max(0, Math.min(10, Math.round(Number(parsed.score ?? 0) * 10) / 10));
    return {
      score,
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 4) : [],
      improvements: Array.isArray(parsed.improvements) ? parsed.improvements.slice(0, 4) : [],
      sampleStrongAnswer: String(parsed.sampleStrongAnswer ?? ''),
    };
  } catch (err) {
    throw formatGeminiError(err);
  }
}
