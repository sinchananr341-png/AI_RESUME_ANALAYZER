import { GoogleGenAI } from '@google/genai';
import { SKILL_TAXONOMY } from './resumeParser.ts';

export interface MockInterviewQuestion {
  index: number;
  category: 'Technical' | 'Project' | 'Skill Gap' | 'Behavioral';
  topic: string;
  question: string;
  interviewerGoal: string;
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
}): Promise<MockInterviewQuestion[]> {
  const ai = getGeminiClient();

  const focusGuidance =
    params.focusMode === 'technical'
      ? 'Focus heavily on technical depth, system architecture, coding concepts, and missing skills.'
      : params.focusMode === 'behavioral'
        ? 'Focus primarily on behavioral STAR scenarios, teamwork, ownership, and project trade-offs.'
        : 'Balance technical questions, candidate project deep-dives, skill-gap checks, and behavioral STAR questions.';

  const prompt = `Generate 5 realistic, tailored job interview questions for this candidate applying to the role below.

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

Return exactly 5 questions ordered cleanly from foundational warmup to deeper role-specific scenarios.`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: prompt,
      system_instruction:
        'You are a senior technical interviewer conducting a structured job interview. Ground every question in the provided resume and job description without inventing fake projects the candidate did not list.',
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
                },
                required: ['index', 'category', 'topic', 'question', 'interviewerGoal'],
              },
            },
          },
          required: ['questions'],
        },
      },
    });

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
    }));
  } catch (err) {
    throw formatGeminiError(err);
  }
}

export async function evaluateMockInterviewAnswer(params: {
  jobTitle: string;
  jobDescription: string;
  candidateSkills: string[];
  question: MockInterviewQuestion;
  answerText: string;
}): Promise<Omit<MockInterviewAnswerEvaluation, 'questionIndex' | 'answerText' | 'evaluatedAt'>> {
  const ai = getGeminiClient();

  const prompt = `Evaluate this candidate's interview response fairly and constructively.

Target Role: ${params.jobTitle}
Job Description Summary: ${params.jobDescription.slice(0, 900)}
Candidate Listed Skills: ${params.candidateSkills.join(', ') || 'General'}

Interview Question (${params.question.category} - ${params.question.topic}):
${params.question.question}

What the interviewer looks for:
${params.question.interviewerGoal}

Candidate Answer:
${params.answerText.slice(0, 3000)}

Provide:
- score: integer 0 to 10 (be realistic and calibrated: vague 1-line answers score 2-4, solid answers score 6-8, detailed concrete answers score 9-10)
- strengths: 2-3 specific positive points
- improvements: 2-3 concrete, actionable improvements
- sampleStrongAnswer: a concise 3-5 sentence example of a strong answer for this role`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: prompt,
      system_instruction:
        'You are an objective, encouraging technical hiring panelist giving clear rubric feedback.',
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
    });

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
