import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { db, initDatabase, UPLOADS_DIR } from './server/db.ts';
import {
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
  signSessionToken,
  requireAuth,
  requireRecruiter,
  type AuthenticatedRequest,
  type AuthUser,
} from './server/auth.ts';
import {
  extractTextFromPdfBuffer,
  parseResumeText,
  analyzeParsedResume,
} from './server/resumeParser.ts';
import {
  compareResumeWithJobs,
  enrichRoadmapStages,
  generateLearningRoadmap,
  type JobRoleRecord,
  type RoadmapStage,
} from './server/nlpMatcher.ts';
import {
  predictCareerForResume,
  trainAndSaveModels,
} from './server/mlEngine.ts';
import { buildMockInterviewPdfBuffer, buildPdfReportBuffer } from './server/pdfReport.ts';
import { buildProjectDocsPdfBuffer } from './server/projectDocsPdf.ts';
import { ensureDemoData } from './server/seedDemo.ts';
import {
  extractSkillsFromJobDescriptionText,
  generateMockInterviewQuestions,
  evaluateMockInterviewAnswer,
  type MockInterviewDifficulty,
  type MockInterviewQuestion,
  type MockInterviewAnswerEvaluation,
} from './server/mockInterview.ts';

const PORT = 3000;
const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB

// Helper to map job rows visible to the current user (system roles + recruiter roles + user's own uploaded JDs)
function loadAllJobRoles(viewerUserId?: number): Array<JobRoleRecord & { created_by_user_id: number | null; is_system_role: number; created_at: string }> {
  const rows = db.prepare(`
    SELECT jd.* FROM job_descriptions jd
    LEFT JOIN users u ON u.id = jd.created_by_user_id
    WHERE jd.is_system_role = 1
       OR u.role = 'recruiter'
       OR (? IS NOT NULL AND jd.created_by_user_id = ?)
    ORDER BY jd.is_system_role ASC, jd.id DESC
  `).all(viewerUserId ?? null, viewerUserId ?? null) as Array<{
    id: number;
    created_by_user_id: number | null;
    title: string;
    company: string;
    category: string;
    experience_level: string;
    description: string;
    required_technical_skills_json: string;
    required_soft_skills_json: string;
    is_system_role: number;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    created_by_user_id: r.created_by_user_id,
    title: r.title,
    company: r.company,
    category: r.category,
    experience_level: r.experience_level,
    description: r.description,
    required_technical_skills: JSON.parse(r.required_technical_skills_json) as string[],
    required_soft_skills: JSON.parse(r.required_soft_skills_json) as string[],
    is_system_role: r.is_system_role,
    created_at: r.created_at,
  }));
}

function getFullResumeRecord(resumeId: number) {
  const row = db.prepare('SELECT * FROM resumes WHERE id = ?').get(resumeId) as
    | {
        id: number;
        user_id: number;
        filename: string;
        file_path: string;
        file_size: number;
        extracted_text: string;
        word_count: number;
        candidate_name: string | null;
        email: string | null;
        phone: string | null;
        education_json: string;
        projects_json: string;
        certifications_json: string;
        experience_json: string;
        uploaded_at: string;
      }
    | undefined;
  if (!row) return null;

  const skills = db
    .prepare('SELECT skill_name, skill_type, confidence FROM extracted_skills WHERE resume_id = ? ORDER BY confidence DESC, skill_name ASC')
    .all(resumeId) as Array<{ skill_name: string; skill_type: 'technical' | 'soft'; confidence: number }>;

  const analysis = db
    .prepare('SELECT * FROM resume_analyses WHERE resume_id = ? ORDER BY id DESC LIMIT 1')
    .get(resumeId) as
    | {
        id: number;
        quality_score: number;
        completeness_score: number;
        technical_score: number;
        soft_skill_score: number;
        project_score: number;
        experience_score: number;
        education_score: number;
        certifications_score: number;
        strengths_json: string;
        missing_info_json: string;
        suggestions_json: string;
        keywords_json: string;
        analyzed_at: string;
      }
    | undefined;

  const prediction = db
    .prepare('SELECT * FROM career_predictions WHERE resume_id = ? ORDER BY id DESC LIMIT 1')
    .get(resumeId) as
    | {
        id: number;
        predicted_role: string;
        confidence: number;
        model_used: string;
        top_three_json: string;
        supporting_skills_json: string;
        dt_prediction: string;
        ann_prediction: string;
        created_at: string;
      }
    | undefined;

  return {
    id: row.id,
    user_id: row.user_id,
    filename: row.filename,
    file_size: row.file_size,
    extracted_text: row.extracted_text,
    word_count: row.word_count,
    candidate_name: row.candidate_name,
    email: row.email,
    phone: row.phone,
    education: JSON.parse(row.education_json) as string[],
    projects: JSON.parse(row.projects_json) as string[],
    certifications: JSON.parse(row.certifications_json) as string[],
    experience: JSON.parse(row.experience_json) as string[],
    uploaded_at: row.uploaded_at,
    technical_skills: skills.filter((s) => s.skill_type === 'technical').map((s) => s.skill_name),
    soft_skills: skills.filter((s) => s.skill_type === 'soft').map((s) => s.skill_name),
    skills,
    analysis: analysis
      ? {
          id: analysis.id,
          quality_score: analysis.quality_score,
          completeness_score: analysis.completeness_score,
          technical_score: analysis.technical_score,
          soft_skill_score: analysis.soft_skill_score,
          project_score: analysis.project_score,
          experience_score: analysis.experience_score,
          education_score: analysis.education_score,
          certifications_score: analysis.certifications_score,
          strengths: JSON.parse(analysis.strengths_json) as string[],
          missing_info: JSON.parse(analysis.missing_info_json) as string[],
          suggestions: JSON.parse(analysis.suggestions_json) as string[],
          keywords: JSON.parse(analysis.keywords_json) as Array<{ term: string; count: number }>,
          analyzed_at: analysis.analyzed_at,
        }
      : null,
    prediction: prediction
      ? {
          id: prediction.id,
          predicted_role: prediction.predicted_role,
          confidence: prediction.confidence,
          model_used: prediction.model_used,
          top_three: JSON.parse(prediction.top_three_json) as Array<{ role: string; probability: number }>,
          supporting_skills: JSON.parse(prediction.supporting_skills_json) as string[],
          dt_prediction: prediction.dt_prediction,
          ann_prediction: prediction.ann_prediction,
          created_at: prediction.created_at,
        }
      : null,
  };
}

function runAndStoreAnalysisAndPrediction(resumeId: number, userId: number, extractedText: string) {
  const parsed = parseResumeText(extractedText);
  const analysis = analyzeParsedResume(parsed);
  const prediction = predictCareerForResume(parsed);

  // Refresh extracted skills
  db.prepare('DELETE FROM extracted_skills WHERE resume_id = ?').run(resumeId);
  const skillStmt = db.prepare(
    'INSERT INTO extracted_skills (resume_id, skill_name, skill_type, confidence) VALUES (?, ?, ?, ?)'
  );
  for (const sk of parsed.skillsWithConfidence) {
    skillStmt.run(resumeId, sk.name, sk.type, sk.confidence);
  }

  db.prepare(`
    INSERT INTO resume_analyses (
      resume_id, user_id, quality_score, completeness_score, technical_score, soft_skill_score,
      project_score, experience_score, education_score, certifications_score,
      strengths_json, missing_info_json, suggestions_json, keywords_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    resumeId,
    userId,
    analysis.qualityScore,
    analysis.completenessScore,
    analysis.technicalScore,
    analysis.softSkillScore,
    analysis.projectScore,
    analysis.experienceScore,
    analysis.educationScore,
    analysis.certificationsScore,
    JSON.stringify(analysis.strengths),
    JSON.stringify(analysis.missingInfo),
    JSON.stringify(analysis.suggestions),
    JSON.stringify(analysis.keywords)
  );

  db.prepare(`
    INSERT INTO career_predictions (
      resume_id, user_id, predicted_role, confidence, model_used,
      top_three_json, supporting_skills_json, dt_prediction, ann_prediction
    ) VALUES (?, ?, ?, ?, 'ANN', ?, ?, ?, ?)
  `).run(
    resumeId,
    userId,
    prediction.predictedRole,
    prediction.confidence,
    JSON.stringify(prediction.topThree),
    JSON.stringify(prediction.supportingSkills),
    `${prediction.dtPrediction.role} (${prediction.dtPrediction.confidence}%)`,
    `${prediction.annPrediction.role} (${prediction.annPrediction.confidence}%)`
  );

  return { parsed, analysis, prediction };
}

function getUserProfileBundle(user: AuthUser) {
  if (user.role === 'recruiter') {
    const recProfile = db
      .prepare('SELECT company_name, designation, industry, website, updated_at FROM recruiter_profiles WHERE user_id = ?')
      .get(user.id) as Record<string, unknown> | undefined;
    return { user, profile: recProfile ?? null };
  }
  const candProfile = db
    .prepare('SELECT phone, headline, location, degree, experience_years, share_with_recruiters, updated_at FROM user_profiles WHERE user_id = ?')
    .get(user.id) as Record<string, unknown> | undefined;
  return { user, profile: candProfile ?? null };
}

async function startServer() {
  initDatabase();
  trainAndSaveModels(false);
  await ensureDemoData();

  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_PDF_BYTES },
  });

  // --- AUTH ROUTES ---
  app.post('/api/auth/register', (req, res) => {
    try {
      const { email, username, password, full_name, role, company_name } = req.body ?? {};
      if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }
      if (!username || typeof username !== 'string' || username.trim().length < 3) {
        res.status(400).json({ error: 'Username must be at least 3 characters.' });
        return;
      }
      if (!full_name || typeof full_name !== 'string' || full_name.trim().length < 2) {
        res.status(400).json({ error: 'Full name is required.' });
        return;
      }
      const pwError = validatePasswordStrength(password);
      if (pwError) {
        res.status(400).json({ error: pwError });
        return;
      }
      const userRole: 'candidate' | 'recruiter' = role === 'recruiter' ? 'recruiter' : 'candidate';
      const normalizedEmail = email.trim().toLowerCase();
      const normalizedUsername = username.trim().toLowerCase();

      const duplicate = db
        .prepare('SELECT id FROM users WHERE email = ? OR username = ?')
        .get(normalizedEmail, normalizedUsername);
      if (duplicate) {
        res.status(409).json({ error: 'An account with this email or username already exists.' });
        return;
      }

      const pwHash = hashPassword(password);
      const insertUser = db.prepare(`
        INSERT INTO users (email, username, password_hash, role, full_name, is_demo)
        VALUES (?, ?, ?, ?, ?, 0)
      `).run(normalizedEmail, normalizedUsername, pwHash, userRole, full_name.trim());
      const userId = Number(insertUser.lastInsertRowid);

      if (userRole === 'recruiter') {
        db.prepare(`
          INSERT INTO recruiter_profiles (user_id, company_name, designation, industry, website)
          VALUES (?, ?, 'Technical Recruiter', 'Technology', '')
        `).run(userId, typeof company_name === 'string' ? company_name.trim() : '');
      } else {
        db.prepare(`
          INSERT INTO user_profiles (user_id, phone, headline, location, degree, experience_years, share_with_recruiters)
          VALUES (?, '', '', '', '', 0, 0)
        `).run(userId);
      }

      const authUser: AuthUser = {
        id: userId,
        email: normalizedEmail,
        username: normalizedUsername,
        role: userRole,
        full_name: full_name.trim(),
        is_demo: 0,
      };
      const token = signSessionToken(authUser);
      res.status(201).json({ token, ...getUserProfileBundle(authUser) });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Unable to create account.' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const { identifier, password } = req.body ?? {};
      if (!identifier || typeof identifier !== 'string' || !password || typeof password !== 'string') {
        res.status(400).json({ error: 'Email/username and password are required.' });
        return;
      }
      const key = identifier.trim().toLowerCase();
      const row = db
        .prepare('SELECT id, email, username, password_hash, role, full_name, is_demo FROM users WHERE email = ? OR username = ?')
        .get(key, key) as (AuthUser & { password_hash: string }) | undefined;

      if (!row || !verifyPassword(password, row.password_hash)) {
        res.status(401).json({ error: 'Invalid credentials.' });
        return;
      }

      const authUser: AuthUser = {
        id: row.id,
        email: row.email,
        username: row.username,
        role: row.role,
        full_name: row.full_name,
        is_demo: row.is_demo,
      };
      const token = signSessionToken(authUser);
      res.json({ token, ...getUserProfileBundle(authUser) });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Authentication failed.' });
    }
  });

  app.post('/api/auth/demo', (req, res) => {
    const requestedRole = req.body?.role === 'recruiter' ? 'recruiter' : 'candidate';
    const row = db
      .prepare('SELECT id, email, username, role, full_name, is_demo FROM users WHERE is_demo = 1 AND role = ? LIMIT 1')
      .get(requestedRole) as AuthUser | undefined;

    if (!row) {
      res.status(404).json({ error: 'Demo profile unavailable.' });
      return;
    }
    const token = signSessionToken(row);
    res.json({ token, ...getUserProfileBundle(row) });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json(getUserProfileBundle(req.user!));
  });

  app.put('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const body = req.body ?? {};

    if (typeof body.full_name === 'string' && body.full_name.trim().length >= 2) {
      db.prepare('UPDATE users SET full_name = ? WHERE id = ?').run(body.full_name.trim(), user.id);
      user.full_name = body.full_name.trim();
    }

    if (user.role === 'recruiter') {
      db.prepare(`
        INSERT INTO recruiter_profiles (user_id, company_name, designation, industry, website, updated_at)
        VALUES (?, ?, ?, ?, ?, datetime('now'))
        ON CONFLICT(user_id) DO UPDATE SET
          company_name = excluded.company_name,
          designation = excluded.designation,
          industry = excluded.industry,
          website = excluded.website,
          updated_at = datetime('now')
      `).run(
        user.id,
        String(body.company_name ?? '').slice(0, 120),
        String(body.designation ?? '').slice(0, 120),
        String(body.industry ?? '').slice(0, 120),
        String(body.website ?? '').slice(0, 200)
      );
    } else {
      const expYears = Number(body.experience_years);
      db.prepare(`
        INSERT INTO user_profiles (user_id, phone, headline, location, degree, experience_years, share_with_recruiters, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
        ON CONFLICT(user_id) DO UPDATE SET
          phone = excluded.phone,
          headline = excluded.headline,
          location = excluded.location,
          degree = excluded.degree,
          experience_years = excluded.experience_years,
          share_with_recruiters = excluded.share_with_recruiters,
          updated_at = datetime('now')
      `).run(
        user.id,
        String(body.phone ?? '').slice(0, 40),
        String(body.headline ?? '').slice(0, 160),
        String(body.location ?? '').slice(0, 100),
        String(body.degree ?? '').slice(0, 120),
        Number.isFinite(expYears) && expYears >= 0 ? Math.min(50, expYears) : 0,
        body.share_with_recruiters ? 1 : 0
      );
    }

    res.json(getUserProfileBundle(user));
  });

  // --- DASHBOARD SUMMARY ---
  app.get('/api/dashboard', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const resumes = db
      .prepare('SELECT id, filename, file_size, word_count, uploaded_at FROM resumes WHERE user_id = ? ORDER BY id DESC')
      .all(user.id) as Array<{ id: number; filename: string; file_size: number; word_count: number; uploaded_at: string }>;

    const fullResumes = resumes.map((r) => getFullResumeRecord(r.id)).filter(Boolean);
    const latestResume = fullResumes[0] ?? null;

    const jobs = loadAllJobRoles(user.id);
    let matchingRolesCount = 0;
    let topMatches: ReturnType<typeof compareResumeWithJobs> = [];

    if (latestResume) {
      topMatches = compareResumeWithJobs(
        latestResume.extracted_text,
        latestResume.technical_skills,
        latestResume.soft_skills,
        jobs
      );
      matchingRolesCount = topMatches.filter((m) => m.compatibilityPct >= 50).length;
    }

    const analysisHistory = db
      .prepare(`
        SELECT ra.id, ra.resume_id, r.filename, ra.quality_score, ra.completeness_score,
               ra.technical_score, ra.analyzed_at, cp.predicted_role, cp.confidence
        FROM resume_analyses ra
        JOIN resumes r ON r.id = ra.resume_id
        LEFT JOIN career_predictions cp ON cp.resume_id = ra.resume_id
        WHERE ra.user_id = ?
        ORDER BY ra.id DESC
        LIMIT 20
      `)
      .all(user.id);

    res.json({
      totalResumesAnalyzed: resumes.length,
      latestScore: latestResume?.analysis?.quality_score ?? null,
      matchingRolesCount,
      latestResume,
      topMatches: topMatches.slice(0, 5),
      analysisHistory,
      totalJobRoles: jobs.length,
    });
  });

  // --- RESUMES MODULE ---
  app.get('/api/resumes', requireAuth, (req: AuthenticatedRequest, res) => {
    const rows = db
      .prepare('SELECT id FROM resumes WHERE user_id = ? ORDER BY id DESC')
      .all(req.user!.id) as Array<{ id: number }>;
    const items = rows.map((r) => getFullResumeRecord(r.id)).filter(Boolean);
    res.json({ resumes: items });
  });

  app.post('/api/resumes/upload', requireAuth, (req: AuthenticatedRequest, res) => {
    upload.single('resume')(req, res, async (uploadErr: unknown) => {
      if (uploadErr) {
        if (uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE') {
          res.status(400).json({ error: 'File exceeds the 5 MB maximum upload limit.' });
          return;
        }
        res.status(400).json({ error: 'File upload failed.' });
        return;
      }

      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please select a PDF resume file.' });
        return;
      }

      const ext = path.extname(file.originalname).toLowerCase();
      if (ext !== '.pdf' && file.mimetype !== 'application/pdf') {
        res.status(400).json({ error: 'Only PDF files (.pdf) are supported.' });
        return;
      }
      if (file.size === 0) {
        res.status(400).json({ error: 'Uploaded PDF file is empty.' });
        return;
      }

      try {
        const extractedText = await extractTextFromPdfBuffer(file.buffer);
        const parsed = parseResumeText(extractedText);

        // Save PDF safely confined to UPLOADS_DIR
        const safeBasename = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
        const storedFilename = `${crypto.randomUUID()}_${safeBasename}`;
        const resolvedPath = path.resolve(UPLOADS_DIR, storedFilename);
        if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
          res.status(400).json({ error: 'Invalid upload destination.' });
          return;
        }
        fs.writeFileSync(resolvedPath, file.buffer);

        const insertRes = db.prepare(`
          INSERT INTO resumes (
            user_id, filename, file_path, file_size, extracted_text, word_count,
            candidate_name, email, phone, education_json, projects_json, certifications_json, experience_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          req.user!.id,
          safeBasename,
          storedFilename,
          file.size,
          parsed.extractedText,
          parsed.wordCount,
          parsed.candidateName,
          parsed.email,
          parsed.phone,
          JSON.stringify(parsed.education),
          JSON.stringify(parsed.projects),
          JSON.stringify(parsed.certifications),
          JSON.stringify(parsed.experience)
        );
        const resumeId = Number(insertRes.lastInsertRowid);

        runAndStoreAnalysisAndPrediction(resumeId, req.user!.id, parsed.extractedText);
        const fullResume = getFullResumeRecord(resumeId);
        res.status(201).json({ resume: fullResume });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to parse PDF resume.';
        res.status(400).json({ error: message });
      }
    });
  });

  app.post('/api/resumes/:id/analyze', requireAuth, (req: AuthenticatedRequest, res) => {
    const resumeId = Number(req.params.id);
    if (!Number.isInteger(resumeId)) {
      res.status(400).json({ error: 'Invalid resume ID.' });
      return;
    }
    const row = db
      .prepare('SELECT id, user_id, extracted_text FROM resumes WHERE id = ? AND user_id = ?')
      .get(resumeId, req.user!.id) as { id: number; user_id: number; extracted_text: string } | undefined;

    if (!row) {
      res.status(404).json({ error: 'Resume not found.' });
      return;
    }

    runAndStoreAnalysisAndPrediction(row.id, row.user_id, row.extracted_text);
    res.json({ resume: getFullResumeRecord(row.id) });
  });

  app.delete('/api/resumes/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const resumeId = Number(req.params.id);
    if (!Number.isInteger(resumeId)) {
      res.status(400).json({ error: 'Invalid resume ID.' });
      return;
    }
    const row = db
      .prepare('SELECT id, file_path FROM resumes WHERE id = ? AND user_id = ?')
      .get(resumeId, req.user!.id) as { id: number; file_path: string } | undefined;

    if (!row) {
      res.status(404).json({ error: 'Resume not found.' });
      return;
    }

    const resolvedPath = path.resolve(UPLOADS_DIR, path.basename(row.file_path));
    if (resolvedPath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolvedPath)) {
      fs.unlinkSync(resolvedPath);
    }
    db.prepare('DELETE FROM resumes WHERE id = ? AND user_id = ?').run(resumeId, req.user!.id);
    res.json({ deleted: true, id: resumeId });
  });

  // --- JOB DESCRIPTIONS & MATCHING ---
  app.get('/api/jobs', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ jobs: loadAllJobRoles(req.user!.id) });
  });

  // Upload or paste a custom Job Description (available to both Candidates and Recruiters)
  app.post('/api/jobs/upload', requireAuth, (req: AuthenticatedRequest, res) => {
    upload.single('jdFile')(req, res, async (uploadErr: unknown) => {
      if (uploadErr) {
        if (uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE') {
          res.status(400).json({ error: 'Job description file exceeds the 5 MB limit.' });
          return;
        }
        res.status(400).json({ error: 'Job description file upload failed.' });
        return;
      }

      try {
        const body = req.body ?? {};
        let descriptionText = typeof body.description === 'string' ? body.description.trim() : '';
        let inferredTitle = typeof body.title === 'string' ? body.title.trim() : '';

        if (req.file) {
          const ext = path.extname(req.file.originalname).toLowerCase();
          if (req.file.size === 0) {
            res.status(400).json({ error: 'Uploaded job description file is empty.' });
            return;
          }
          if (ext === '.pdf' || req.file.mimetype === 'application/pdf') {
            descriptionText = await extractTextFromPdfBuffer(req.file.buffer);
          } else if (ext === '.txt' || req.file.mimetype.startsWith('text/')) {
            descriptionText = req.file.buffer.toString('utf8').trim();
          } else {
            res.status(400).json({ error: 'Job description file must be a PDF (.pdf) or plain text (.txt) file.' });
            return;
          }

          if (!inferredTitle) {
            inferredTitle = req.file.originalname.replace(/\.(pdf|txt)$/i, '').replace(/[_-]+/g, ' ').trim();
          }
        }

        if (!descriptionText || descriptionText.length < 20) {
          res.status(400).json({ error: 'Please paste job description text or upload a readable JD file (minimum 20 characters).' });
          return;
        }

        const title = (inferredTitle || 'Custom Target Role').slice(0, 120);
        const company = typeof body.company === 'string' && body.company.trim()
          ? body.company.trim().slice(0, 120)
          : 'Custom Uploaded JD';
        const experienceLevel = typeof body.experience_level === 'string' && body.experience_level.trim()
          ? body.experience_level.trim().slice(0, 40)
          : '0–3 Years';

        const autoExtracted = extractSkillsFromJobDescriptionText(descriptionText);
        const manualTech = typeof body.required_technical_skills === 'string'
          ? body.required_technical_skills.split(',').map((s: string) => s.trim()).filter(Boolean)
          : Array.isArray(body.required_technical_skills)
            ? body.required_technical_skills.map((s: unknown) => String(s).trim()).filter(Boolean)
            : [];

        const techList = Array.from(new Set([...manualTech, ...autoExtracted.technicalSkills]));
        const softList = autoExtracted.softSkills;

        const insertJob = db.prepare(`
          INSERT INTO job_descriptions (
            created_by_user_id, title, company, category, experience_level,
            description, required_technical_skills_json, required_soft_skills_json, is_system_role
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
        `).run(
          req.user!.id,
          title,
          company,
          title.slice(0, 80),
          experienceLevel,
          descriptionText.slice(0, 6000),
          JSON.stringify(techList.length > 0 ? techList : ['Problem Solving', 'Software Engineering']),
          JSON.stringify(softList)
        );

        const createdId = Number(insertJob.lastInsertRowid);
        const jobs = loadAllJobRoles(req.user!.id);
        res.status(201).json({ job: jobs.find((j) => j.id === createdId), jobs });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to parse job description.';
        res.status(400).json({ error: msg });
      }
    });
  });

  app.post('/api/jobs', requireAuth, requireRecruiter, (req: AuthenticatedRequest, res) => {
    const { title, company, category, experience_level, description, required_technical_skills, required_soft_skills } = req.body ?? {};
    if (!title || typeof title !== 'string' || !description || typeof description !== 'string') {
      res.status(400).json({ error: 'Job title and description are required.' });
      return;
    }
    const techList = Array.isArray(required_technical_skills)
      ? required_technical_skills.map((s) => String(s).trim()).filter(Boolean)
      : String(required_technical_skills ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    const softList = Array.isArray(required_soft_skills)
      ? required_soft_skills.map((s) => String(s).trim()).filter(Boolean)
      : String(required_soft_skills ?? '').split(',').map((s) => s.trim()).filter(Boolean);

    if (techList.length === 0) {
      res.status(400).json({ error: 'Specify at least one required technical skill.' });
      return;
    }

    const insertJob = db.prepare(`
      INSERT INTO job_descriptions (
        created_by_user_id, title, company, category, experience_level,
        description, required_technical_skills_json, required_soft_skills_json, is_system_role
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
    `).run(
      req.user!.id,
      title.trim().slice(0, 120),
      typeof company === 'string' && company.trim() ? company.trim().slice(0, 120) : 'Partner Organization',
      typeof category === 'string' && category.trim() ? category.trim().slice(0, 80) : title.trim().slice(0, 80),
      typeof experience_level === 'string' && experience_level.trim() ? experience_level.trim().slice(0, 40) : '0–3 Years',
      description.trim().slice(0, 2000),
      JSON.stringify(techList),
      JSON.stringify(softList.length > 0 ? softList : ['Communication', 'Problem Solving'])
    );

    const createdId = Number(insertJob.lastInsertRowid);
    const jobs = loadAllJobRoles(req.user!.id);
    res.status(201).json({ job: jobs.find((j) => j.id === createdId), jobs });
  });

  app.delete('/api/jobs/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const jobId = Number(req.params.id);
    const job = db
      .prepare('SELECT id, is_system_role, created_by_user_id FROM job_descriptions WHERE id = ?')
      .get(jobId) as { id: number; is_system_role: number; created_by_user_id: number | null } | undefined;

    if (!job) {
      res.status(404).json({ error: 'Job role not found.' });
      return;
    }
    if (job.is_system_role === 1 || job.created_by_user_id !== req.user!.id) {
      res.status(403).json({ error: 'You can only remove custom job descriptions you uploaded.' });
      return;
    }
    db.prepare('DELETE FROM job_descriptions WHERE id = ?').run(jobId);
    res.json({ deleted: true, jobs: loadAllJobRoles(req.user!.id) });
  });

  app.post('/api/match', requireAuth, (req: AuthenticatedRequest, res) => {
    const { resumeId, jobId } = req.body ?? {};
    const parsedResumeId = Number(resumeId);
    if (!Number.isInteger(parsedResumeId)) {
      res.status(400).json({ error: 'Valid resumeId is required.' });
      return;
    }

    const resume = getFullResumeRecord(parsedResumeId);
    if (!resume || resume.user_id !== req.user!.id) {
      res.status(404).json({ error: 'Resume not found.' });
      return;
    }

    const jobs = loadAllJobRoles(req.user!.id);
    const comparisons = compareResumeWithJobs(
      resume.extracted_text,
      resume.technical_skills,
      resume.soft_skills,
      jobs
    );

    const targetJobId = jobId ? Number(jobId) : comparisons[0]?.jobId;
    const selectedComparison = comparisons.find((c) => c.jobId === targetJobId) ?? comparisons[0];

    if (selectedComparison) {
      db.prepare(`
        INSERT INTO skill_gaps (
          resume_id, user_id, job_id, job_title, matched_skills_json,
          missing_technical_json, missing_soft_json, coverage_pct, compatibility_pct, priority_skills_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        resume.id,
        req.user!.id,
        selectedComparison.jobId,
        selectedComparison.jobTitle,
        JSON.stringify(selectedComparison.matchedSkills),
        JSON.stringify(selectedComparison.missingTechnicalSkills),
        JSON.stringify(selectedComparison.missingSoftSkills),
        selectedComparison.coveragePct,
        selectedComparison.compatibilityPct,
        JSON.stringify(selectedComparison.prioritySkills)
      );
    }

    res.json({
      selectedMatch: selectedComparison,
      allRoleComparisons: comparisons,
    });
  });

  // --- ML MODEL EVALUATION & RETRAIN ---
  app.get('/api/career/model-metrics', requireAuth, (_req, res) => {
    const bundle = trainAndSaveModels(false);
    res.json({ evaluation: bundle.evaluation });
  });

  app.post('/api/career/retrain', requireAuth, (_req, res) => {
    const bundle = trainAndSaveModels(true);
    res.json({ evaluation: bundle.evaluation });
  });

  // --- LEARNING ROADMAP ---
  app.get('/api/roadmap', requireAuth, (req: AuthenticatedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM learning_roadmaps WHERE user_id = ? ORDER BY updated_at DESC, id DESC')
      .all(req.user!.id) as Array<{
      id: number;
      user_id: number;
      resume_id: number | null;
      target_role: string;
      stages_json: string;
      completed_milestones_json: string;
      created_at: string;
      updated_at: string;
    }>;

    res.json({
      roadmaps: rows.map((r) => ({
        id: r.id,
        resume_id: r.resume_id,
        target_role: r.target_role,
        stages: enrichRoadmapStages(JSON.parse(r.stages_json) as RoadmapStage[]),
        completed_milestones: JSON.parse(r.completed_milestones_json) as string[],
        created_at: r.created_at,
        updated_at: r.updated_at,
      })),
    });
  });

  app.post('/api/roadmap/generate', requireAuth, (req: AuthenticatedRequest, res) => {
    const { resumeId, targetRole } = req.body ?? {};
    if (!targetRole || typeof targetRole !== 'string') {
      res.status(400).json({ error: 'Target role is required.' });
      return;
    }

    const jobs = loadAllJobRoles(req.user!.id);
    const matchedJob = jobs.find((j) => j.title.toLowerCase() === targetRole.trim().toLowerCase()) ?? jobs[0];

    let existingTech: string[] = [];
    let existingSoft: string[] = [];
    let resolvedResumeId: number | null = null;

    if (resumeId) {
      const resume = getFullResumeRecord(Number(resumeId));
      if (resume && resume.user_id === req.user!.id) {
        existingTech = resume.technical_skills;
        existingSoft = resume.soft_skills;
        resolvedResumeId = resume.id;
      }
    }

    const existingLower = new Set([...existingTech, ...existingSoft].map((s) => s.toLowerCase()));
    const missingTech = matchedJob
      ? matchedJob.required_technical_skills.filter((s) => !existingLower.has(s.toLowerCase()))
      : ['Python', 'SQL', 'Git'];
    const missingSoft = matchedJob
      ? matchedJob.required_soft_skills.filter((s) => !existingLower.has(s.toLowerCase()))
      : ['Communication'];

    const stages = generateLearningRoadmap(targetRole.trim(), missingTech, missingSoft, existingTech);

    const existingRoadmap = db
      .prepare('SELECT id FROM learning_roadmaps WHERE user_id = ? AND target_role = ?')
      .get(req.user!.id, targetRole.trim()) as { id: number } | undefined;

    let roadmapId: number;
    if (existingRoadmap) {
      db.prepare(`
        UPDATE learning_roadmaps
        SET resume_id = ?, stages_json = ?, updated_at = datetime('now')
        WHERE id = ? AND user_id = ?
      `).run(resolvedResumeId, JSON.stringify(stages), existingRoadmap.id, req.user!.id);
      roadmapId = existingRoadmap.id;
    } else {
      const ins = db.prepare(`
        INSERT INTO learning_roadmaps (user_id, resume_id, target_role, stages_json, completed_milestones_json)
        VALUES (?, ?, ?, ?, '[]')
      `).run(req.user!.id, resolvedResumeId, targetRole.trim(), JSON.stringify(stages));
      roadmapId = Number(ins.lastInsertRowid);
    }

    const saved = db.prepare('SELECT * FROM learning_roadmaps WHERE id = ?').get(roadmapId) as {
      id: number;
      resume_id: number | null;
      target_role: string;
      stages_json: string;
      completed_milestones_json: string;
      created_at: string;
      updated_at: string;
    };

    res.json({
      roadmap: {
        id: saved.id,
        resume_id: saved.resume_id,
        target_role: saved.target_role,
        stages: JSON.parse(saved.stages_json) as RoadmapStage[],
        completed_milestones: JSON.parse(saved.completed_milestones_json) as string[],
        created_at: saved.created_at,
        updated_at: saved.updated_at,
      },
    });
  });

  app.patch('/api/roadmap/:id/milestone', requireAuth, (req: AuthenticatedRequest, res) => {
    const roadmapId = Number(req.params.id);
    const { milestoneId } = req.body ?? {};
    if (!milestoneId || typeof milestoneId !== 'string') {
      res.status(400).json({ error: 'milestoneId is required.' });
      return;
    }

    const row = db
      .prepare('SELECT id, completed_milestones_json FROM learning_roadmaps WHERE id = ? AND user_id = ?')
      .get(roadmapId, req.user!.id) as { id: number; completed_milestones_json: string } | undefined;

    if (!row) {
      res.status(404).json({ error: 'Roadmap not found.' });
      return;
    }

    const set = new Set(JSON.parse(row.completed_milestones_json) as string[]);
    if (set.has(milestoneId)) set.delete(milestoneId);
    else set.add(milestoneId);

    const updated = Array.from(set);
    db.prepare(`UPDATE learning_roadmaps SET completed_milestones_json = ?, updated_at = datetime('now') WHERE id = ?`)
      .run(JSON.stringify(updated), roadmapId);

    res.json({ id: roadmapId, completed_milestones: updated });
  });

  // --- DOWNLOADABLE PDF REPORT ---
  app.get('/api/reports/:resumeId/pdf', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const resumeId = Number(req.params.resumeId);
      const resume = getFullResumeRecord(resumeId);
      if (!resume) {
        res.status(404).json({ error: 'Resume not found.' });
        return;
      }

      // Access check: owner OR recruiter when candidate opted into sharing
      if (resume.user_id !== req.user!.id) {
        if (req.user!.role !== 'recruiter') {
          res.status(403).json({ error: 'Unauthorized report access.' });
          return;
        }
        const optIn = db
          .prepare('SELECT share_with_recruiters FROM user_profiles WHERE user_id = ?')
          .get(resume.user_id) as { share_with_recruiters: number } | undefined;
        if (!optIn || optIn.share_with_recruiters !== 1) {
          res.status(403).json({ error: 'Candidate has not shared their profile with recruiters.' });
          return;
        }
      }

      const jobs = loadAllJobRoles(req.user!.id);
      const topMatches = compareResumeWithJobs(
        resume.extracted_text,
        resume.technical_skills,
        resume.soft_skills,
        jobs
      );

      const targetRole = resume.prediction?.predicted_role ?? topMatches[0]?.jobTitle ?? 'Python Developer';
      const topMatchForRole = topMatches.find((m) => m.jobTitle === targetRole) ?? topMatches[0];
      const roadmapStages = generateLearningRoadmap(
        targetRole,
        topMatchForRole?.missingTechnicalSkills ?? [],
        topMatchForRole?.missingSoftSkills ?? [],
        resume.technical_skills
      );

      const pdfBuffer = await buildPdfReportBuffer({
        generatedAt: new Date().toISOString(),
        resume: {
          filename: resume.filename,
          candidateName: resume.candidate_name,
          email: resume.email,
          phone: resume.phone,
          wordCount: resume.word_count,
          education: resume.education,
          projects: resume.projects,
          certifications: resume.certifications,
          experience: resume.experience,
          technicalSkills: resume.technical_skills,
          softSkills: resume.soft_skills,
        },
        analysis: resume.analysis
          ? {
              qualityScore: resume.analysis.quality_score,
              completenessScore: resume.analysis.completeness_score,
              technicalScore: resume.analysis.technical_score,
              softSkillScore: resume.analysis.soft_skill_score,
              projectScore: resume.analysis.project_score,
              experienceScore: resume.analysis.experience_score,
              strengths: resume.analysis.strengths,
              missingInfo: resume.analysis.missing_info,
              suggestions: resume.analysis.suggestions,
            }
          : null,
        prediction: resume.prediction
          ? {
              predictedRole: resume.prediction.predicted_role,
              confidence: resume.prediction.confidence,
              dtPrediction: resume.prediction.dt_prediction,
              topThree: resume.prediction.top_three,
              supportingSkills: resume.prediction.supporting_skills,
            }
          : null,
        topMatches,
        roadmap: {
          targetRole,
          stages: roadmapStages,
        },
      });

      const downloadName = `CareerAI_Report_${resume.filename.replace(/\.pdf$/i, '')}.pdf`;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
      res.send(pdfBuffer);
    } catch (err) {
      console.error('PDF Report error:', err);
      res.status(500).json({ error: 'Unable to generate PDF report.' });
    }
  });

  // --- COMPLETE PROJECT DOCUMENTATION PDF ---
  app.get('/api/project-docs/pdf', async (_req, res) => {
    try {
      const pdfBuffer = await buildProjectDocsPdfBuffer();
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="CareerAI_Complete_Project_Documentation.pdf"'
      );
      res.send(pdfBuffer);
    } catch (err) {
      console.error('Project Documentation PDF error:', err);
      res.status(500).json({ error: 'Unable to generate project documentation PDF.' });
    }
  });

  // --- AI MOCK INTERVIEW (Tailored to Uploaded Resume + Job Description, Easy/Medium/Hard) ---
  app.get('/api/mock-interview', requireAuth, (req: AuthenticatedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM mock_interviews WHERE user_id = ? ORDER BY updated_at DESC, id DESC')
      .all(req.user!.id) as Array<{
      id: number;
      resume_id: number;
      job_id: number;
      job_title: string;
      focus_mode: string;
      difficulty: string;
      questions_json: string;
      answers_json: string;
      overall_score: number | null;
      created_at: string;
      updated_at: string;
    }>;

    res.json({
      sessions: rows.map((r) => ({
        id: r.id,
        resume_id: r.resume_id,
        job_id: r.job_id,
        job_title: r.job_title,
        focus_mode: r.focus_mode,
        difficulty: (r.difficulty === 'easy' || r.difficulty === 'hard' ? r.difficulty : 'medium') as MockInterviewDifficulty,
        questions: JSON.parse(r.questions_json) as MockInterviewQuestion[],
        answers: JSON.parse(r.answers_json) as MockInterviewAnswerEvaluation[],
        overall_score: r.overall_score,
        created_at: r.created_at,
        updated_at: r.updated_at,
      })),
    });
  });

  app.post('/api/mock-interview/start', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { resumeId, jobId, focusMode, difficulty } = req.body ?? {};
      const parsedResumeId = Number(resumeId);
      const parsedJobId = Number(jobId);

      if (!Number.isInteger(parsedResumeId) || !Number.isInteger(parsedJobId)) {
        res.status(400).json({ error: 'Please select both an uploaded resume and a job description.' });
        return;
      }

      const resume = getFullResumeRecord(parsedResumeId);
      if (!resume || resume.user_id !== req.user!.id) {
        res.status(404).json({ error: 'Resume not found.' });
        return;
      }

      const jobs = loadAllJobRoles(req.user!.id);
      const job = jobs.find((j) => j.id === parsedJobId);
      if (!job) {
        res.status(404).json({ error: 'Job description not found.' });
        return;
      }

      const match = compareResumeWithJobs(
        resume.extracted_text,
        resume.technical_skills,
        resume.soft_skills,
        [job]
      )[0];

      const validFocus = focusMode === 'technical' || focusMode === 'behavioral' ? focusMode : 'mixed';
      const validDifficulty: MockInterviewDifficulty =
        difficulty === 'easy' || difficulty === 'hard' ? difficulty : 'medium';

      const questions = await generateMockInterviewQuestions({
        resumeFilename: resume.filename,
        candidateSkills: [...resume.technical_skills, ...resume.soft_skills],
        candidateProjects: resume.projects,
        candidateExperience: resume.experience,
        jobTitle: job.title,
        jobDescription: job.description,
        requiredSkills: [...job.required_technical_skills, ...job.required_soft_skills],
        missingSkills: match?.missingTechnicalSkills ?? [],
        focusMode: validFocus,
        difficulty: validDifficulty,
      });

      const ins = db.prepare(`
        INSERT INTO mock_interviews (user_id, resume_id, job_id, job_title, focus_mode, difficulty, questions_json, answers_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, '[]')
      `).run(
        req.user!.id,
        resume.id,
        job.id,
        job.title,
        validFocus,
        validDifficulty,
        JSON.stringify(questions)
      );

      const sessionId = Number(ins.lastInsertRowid);
      const row = db.prepare('SELECT * FROM mock_interviews WHERE id = ?').get(sessionId) as {
        id: number;
        resume_id: number;
        job_id: number;
        job_title: string;
        focus_mode: string;
        difficulty: string;
        questions_json: string;
        answers_json: string;
        overall_score: number | null;
        created_at: string;
        updated_at: string;
      };

      res.status(201).json({
        session: {
          id: row.id,
          resume_id: row.resume_id,
          job_id: row.job_id,
          job_title: row.job_title,
          focus_mode: row.focus_mode,
          difficulty: (row.difficulty === 'easy' || row.difficulty === 'hard' ? row.difficulty : 'medium') as MockInterviewDifficulty,
          questions: JSON.parse(row.questions_json) as MockInterviewQuestion[],
          answers: JSON.parse(row.answers_json) as MockInterviewAnswerEvaluation[],
          overall_score: row.overall_score,
          created_at: row.created_at,
          updated_at: row.updated_at,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start mock interview.';
      const status = msg.includes('GEMINI_API_KEY') || msg.includes('503') || msg.includes('high demand') ? 503 : 500;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/mock-interview/:id/answer', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const sessionId = Number(req.params.id);
      const { questionIndex, answerText } = req.body ?? {};
      const qIdx = Number(questionIndex);

      if (!Number.isInteger(sessionId) || !Number.isInteger(qIdx)) {
        res.status(400).json({ error: 'Valid session and questionIndex are required.' });
        return;
      }
      if (typeof answerText !== 'string' || answerText.trim().length < 5) {
        res.status(400).json({ error: 'Please write an answer (at least 5 characters) before evaluating.' });
        return;
      }

      const row = db
        .prepare('SELECT * FROM mock_interviews WHERE id = ? AND user_id = ?')
        .get(sessionId, req.user!.id) as
        | {
            id: number;
            resume_id: number;
            job_id: number;
            job_title: string;
            focus_mode: string;
            difficulty: string;
            questions_json: string;
            answers_json: string;
            overall_score: number | null;
            created_at: string;
            updated_at: string;
          }
        | undefined;

      if (!row) {
        res.status(404).json({ error: 'Mock interview session not found.' });
        return;
      }

      const questions = JSON.parse(row.questions_json) as MockInterviewQuestion[];
      const targetQuestion = questions.find((q) => q.index === qIdx);
      if (!targetQuestion) {
        res.status(400).json({ error: 'Question not found in this session.' });
        return;
      }

      const validDifficulty: MockInterviewDifficulty =
        row.difficulty === 'easy' || row.difficulty === 'hard' ? row.difficulty : 'medium';

      const resume = getFullResumeRecord(row.resume_id);
      const job = loadAllJobRoles(req.user!.id).find((j) => j.id === row.job_id);

      const evaluation = await evaluateMockInterviewAnswer({
        jobTitle: row.job_title,
        jobDescription: job?.description ?? row.job_title,
        candidateSkills: resume ? [...resume.technical_skills, ...resume.soft_skills] : [],
        difficulty: validDifficulty,
        question: targetQuestion,
        answerText: answerText.trim(),
      });

      const existingAnswers = (JSON.parse(row.answers_json) as MockInterviewAnswerEvaluation[]).filter(
        (a) => a.questionIndex !== qIdx
      );
      const newEntry: MockInterviewAnswerEvaluation = {
        questionIndex: qIdx,
        answerText: answerText.trim(),
        ...evaluation,
        evaluatedAt: new Date().toISOString(),
      };
      const updatedAnswers = [...existingAnswers, newEntry].sort((a, b) => a.questionIndex - b.questionIndex);
      const overallScore =
        updatedAnswers.length > 0
          ? Number((updatedAnswers.reduce((s, a) => s + a.score, 0) / updatedAnswers.length).toFixed(1))
          : null;

      db.prepare(
        `UPDATE mock_interviews SET answers_json = ?, overall_score = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(JSON.stringify(updatedAnswers), overallScore, row.id);

      res.json({
        session: {
          id: row.id,
          resume_id: row.resume_id,
          job_id: row.job_id,
          job_title: row.job_title,
          focus_mode: row.focus_mode,
          difficulty: validDifficulty,
          questions,
          answers: updatedAnswers,
          overall_score: overallScore,
          created_at: row.created_at,
          updated_at: new Date().toISOString(),
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to evaluate answer.';
      const status = msg.includes('GEMINI_API_KEY') || msg.includes('503') || msg.includes('high demand') ? 503 : 500;
      res.status(status).json({ error: msg });
    }
  });

  app.get('/api/mock-interview/:id/pdf', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const sessionId = Number(req.params.id);
      if (!Number.isInteger(sessionId)) {
        res.status(400).json({ error: 'Invalid mock interview session ID.' });
        return;
      }

      const row = db
        .prepare('SELECT * FROM mock_interviews WHERE id = ? AND user_id = ?')
        .get(sessionId, req.user!.id) as
        | {
            id: number;
            resume_id: number;
            job_id: number;
            job_title: string;
            focus_mode: string;
            difficulty: string;
            questions_json: string;
            answers_json: string;
            overall_score: number | null;
          }
        | undefined;

      if (!row) {
        res.status(404).json({ error: 'Mock interview session not found.' });
        return;
      }

      const resume = getFullResumeRecord(row.resume_id);
      const questions = JSON.parse(row.questions_json) as MockInterviewQuestion[];
      const answers = JSON.parse(row.answers_json) as MockInterviewAnswerEvaluation[];

      const pdfBuffer = await buildMockInterviewPdfBuffer({
        generatedAt: new Date().toISOString(),
        jobTitle: row.job_title,
        resumeFilename: resume?.filename ?? 'Uploaded Resume',
        difficulty: row.difficulty || 'medium',
        focusMode: row.focus_mode || 'mixed',
        overallScore: row.overall_score,
        questions,
        answers,
      });

      const safeTitle = row.job_title.replace(/[^a-z0-9_-]+/gi, '_').slice(0, 40);
      const safeDiff = (row.difficulty || 'medium').toLowerCase();
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="CareerAI_MockInterview_${safeTitle}_${safeDiff}.pdf"`
      );
      res.send(pdfBuffer);
    } catch (err) {
      console.error('Mock Interview PDF error:', err);
      res.status(500).json({ error: 'Unable to generate mock interview PDF.' });
    }
  });

  app.delete('/api/mock-interview/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    db.prepare('DELETE FROM mock_interviews WHERE id = ? AND user_id = ?').run(id, req.user!.id);
    res.json({ deleted: true });
  });

  // --- RECRUITER MODULE (Strictly Opt-In Candidates Only) ---
  app.get('/api/recruiter/candidates', requireAuth, requireRecruiter, (req: AuthenticatedRequest, res) => {
    const jobIdParam = req.query.jobId ? Number(req.query.jobId) : null;
    const skillFilter = typeof req.query.skill === 'string' ? req.query.skill.trim().toLowerCase() : '';

    const jobs = loadAllJobRoles(req.user!.id);
    const selectedJob = (jobIdParam ? jobs.find((j) => j.id === jobIdParam) : jobs[0]) ?? jobs[0];

    // Fetch ONLY candidates who explicitly set share_with_recruiters = 1
    const sharedRows = db
      .prepare(`
        SELECT u.id as user_id, u.full_name, u.email as account_email,
               up.headline, up.location, up.degree, up.experience_years,
               (SELECT r.id FROM resumes r WHERE r.user_id = u.id ORDER BY r.id DESC LIMIT 1) as latest_resume_id
        FROM users u
        JOIN user_profiles up ON up.user_id = u.id
        WHERE u.role = 'candidate' AND up.share_with_recruiters = 1
      `)
      .all() as Array<{
      user_id: number;
      full_name: string;
      account_email: string;
      headline: string;
      location: string;
      degree: string;
      experience_years: number;
      latest_resume_id: number | null;
    }>;

    const candidates = sharedRows
      .filter((row) => row.latest_resume_id !== null)
      .map((row) => {
        const resume = getFullResumeRecord(row.latest_resume_id!);
        if (!resume) return null;

        const match = selectedJob
          ? compareResumeWithJobs(resume.extracted_text, resume.technical_skills, resume.soft_skills, [selectedJob])[0]
          : null;

        return {
          user_id: row.user_id,
          full_name: row.full_name,
          headline: row.headline || (resume.prediction?.predicted_role ?? 'Candidate'),
          location: row.location || 'Not provided',
          degree: row.degree || (resume.education[0] ?? 'Not provided'),
          experience_years: row.experience_years,
          resume_id: resume.id,
          filename: resume.filename,
          quality_score: resume.analysis?.quality_score ?? 0,
          predicted_role: resume.prediction?.predicted_role ?? 'Not evaluated',
          technical_skills: resume.technical_skills,
          soft_skills: resume.soft_skills,
          education: resume.education,
          projects: resume.projects,
          experience: resume.experience,
          match,
        };
      })
      .filter((c): c is NonNullable<typeof c> => {
        if (!c) return false;
        if (!skillFilter) return true;
        return (
          c.technical_skills.some((s) => s.toLowerCase().includes(skillFilter)) ||
          c.soft_skills.some((s) => s.toLowerCase().includes(skillFilter)) ||
          c.full_name.toLowerCase().includes(skillFilter)
        );
      })
      .sort((a, b) => (b.match?.compatibilityPct ?? 0) - (a.match?.compatibilityPct ?? 0));

    res.json({ selectedJob, candidates });
  });

  app.get('/api/recruiter/shortlist', requireAuth, requireRecruiter, (req: AuthenticatedRequest, res) => {
    const rows = db
      .prepare(`
        SELECT sc.*, u.full_name as candidate_name, r.filename, jd.title as job_title, jd.company
        FROM shortlisted_candidates sc
        JOIN users u ON u.id = sc.candidate_user_id
        JOIN user_profiles up ON up.user_id = u.id
        JOIN resumes r ON r.id = sc.resume_id
        JOIN job_descriptions jd ON jd.id = sc.job_id
        WHERE sc.recruiter_id = ? AND up.share_with_recruiters = 1
        ORDER BY sc.id DESC
      `)
      .all(req.user!.id);

    res.json({ shortlist: rows });
  });

  app.post('/api/recruiter/shortlist', requireAuth, requireRecruiter, (req: AuthenticatedRequest, res) => {
    const { candidateUserId, resumeId, jobId, matchScore, notes, status } = req.body ?? {};
    const candId = Number(candidateUserId);
    const resId = Number(resumeId);
    const jId = Number(jobId);

    if (!Number.isInteger(candId) || !Number.isInteger(resId) || !Number.isInteger(jId)) {
      res.status(400).json({ error: 'Invalid candidate, resume, or job ID.' });
      return;
    }

    // Verify candidate explicitly opted into sharing
    const consent = db
      .prepare('SELECT share_with_recruiters FROM user_profiles WHERE user_id = ?')
      .get(candId) as { share_with_recruiters: number } | undefined;

    if (!consent || consent.share_with_recruiters !== 1) {
      res.status(403).json({ error: 'Candidate has not shared their profile with recruiters.' });
      return;
    }

    const validStatus = status === 'interview' || status === 'reviewed' ? status : 'shortlisted';
    const score = Number.isFinite(Number(matchScore)) ? Math.round(Number(matchScore)) : 0;

    db.prepare(`
      INSERT INTO shortlisted_candidates (recruiter_id, candidate_user_id, resume_id, job_id, match_score, notes, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(recruiter_id, resume_id, job_id) DO UPDATE SET
        match_score = excluded.match_score,
        notes = excluded.notes,
        status = excluded.status
    `).run(req.user!.id, candId, resId, jId, score, String(notes ?? '').slice(0, 500), validStatus);

    res.status(201).json({ saved: true });
  });

  app.patch('/api/recruiter/shortlist/:id', requireAuth, requireRecruiter, (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const { status, notes } = req.body ?? {};
    const validStatus = status === 'interview' || status === 'reviewed' || status === 'shortlisted' ? status : 'shortlisted';

    db.prepare(`
      UPDATE shortlisted_candidates SET status = ?, notes = COALESCE(?, notes)
      WHERE id = ? AND recruiter_id = ?
    `).run(validStatus, typeof notes === 'string' ? notes.slice(0, 500) : null, id, req.user!.id);

    res.json({ updated: true });
  });

  app.delete('/api/recruiter/shortlist/:id', requireAuth, requireRecruiter, (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    db.prepare('DELETE FROM shortlisted_candidates WHERE id = ? AND recruiter_id = ?').run(id, req.user!.id);
    res.json({ deleted: true });
  });

  // Vite / Static serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CareerAI full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
