import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { db, UPLOADS_DIR } from './db.ts';
import { hashPassword } from './auth.ts';
import { parseResumeText, analyzeParsedResume } from './resumeParser.ts';
import { compareResumeWithJobs, generateLearningRoadmap, type JobRoleRecord } from './nlpMatcher.ts';
import { predictCareerForResume } from './mlEngine.ts';

function createPdfFileFromText(filePath: string, lines: string[]): Promise<number> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);
    doc.font('Helvetica').fontSize(11);
    for (const line of lines) {
      doc.text(line);
    }
    doc.end();
    stream.on('finish', () => {
      const stat = fs.statSync(filePath);
      resolve(stat.size);
    });
    stream.on('error', reject);
  });
}

function getAllJobRoles(): JobRoleRecord[] {
  const rows = db.prepare('SELECT * FROM job_descriptions ORDER BY id ASC').all() as Array<{
    id: number;
    title: string;
    company: string;
    category: string;
    experience_level: string;
    description: string;
    required_technical_skills_json: string;
    required_soft_skills_json: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    company: r.company,
    category: r.category,
    experience_level: r.experience_level,
    description: r.description,
    required_technical_skills: JSON.parse(r.required_technical_skills_json) as string[],
    required_soft_skills: JSON.parse(r.required_soft_skills_json) as string[],
  }));
}

async function seedCandidateWithResume(params: {
  email: string;
  username: string;
  fullName: string;
  isDemo: boolean;
  shareWithRecruiters: boolean;
  headline: string;
  location: string;
  degree: string;
  expYears: number;
  filename: string;
  resumeLines: string[];
}): Promise<{ userId: number; resumeId: number }> {
  const randomSecret = crypto.randomBytes(24).toString('hex');
  const pwHash = hashPassword(randomSecret);

  const userRes = db.prepare(`
    INSERT INTO users (email, username, password_hash, role, full_name, is_demo)
    VALUES (?, ?, ?, 'candidate', ?, ?)
  `).run(params.email, params.username, pwHash, params.fullName, params.isDemo ? 1 : 0);

  const userId = Number(userRes.lastInsertRowid);

  db.prepare(`
    INSERT INTO user_profiles (user_id, phone, headline, location, degree, experience_years, share_with_recruiters)
    VALUES (?, '', ?, ?, ?, ?, ?)
  `).run(userId, params.headline, params.location, params.degree, params.expYears, params.shareWithRecruiters ? 1 : 0);

  const safeFile = `${crypto.randomUUID()}_${params.filename}`;
  const fullPath = path.resolve(UPLOADS_DIR, safeFile);
  const fileSize = await createPdfFileFromText(fullPath, params.resumeLines);
  const rawText = params.resumeLines.join('\n');
  const parsed = parseResumeText(rawText);
  const analysis = analyzeParsedResume(parsed);
  const prediction = predictCareerForResume(parsed);

  const resumeRes = db.prepare(`
    INSERT INTO resumes (
      user_id, filename, file_path, file_size, extracted_text, word_count,
      candidate_name, email, phone, education_json, projects_json, certifications_json, experience_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    userId,
    params.filename,
    safeFile,
    fileSize,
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
  const resumeId = Number(resumeRes.lastInsertRowid);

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

  const jobs = getAllJobRoles();
  const matches = compareResumeWithJobs(parsed.extractedText, parsed.technicalSkills, parsed.softSkills, jobs);
  if (matches.length > 0) {
    const topMatch = matches[0];
    db.prepare(`
      INSERT INTO skill_gaps (
        resume_id, user_id, job_id, job_title, matched_skills_json,
        missing_technical_json, missing_soft_json, coverage_pct, compatibility_pct, priority_skills_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      resumeId,
      userId,
      topMatch.jobId,
      topMatch.jobTitle,
      JSON.stringify(topMatch.matchedSkills),
      JSON.stringify(topMatch.missingTechnicalSkills),
      JSON.stringify(topMatch.missingSoftSkills),
      topMatch.coveragePct,
      topMatch.compatibilityPct,
      JSON.stringify(topMatch.prioritySkills)
    );

    const roadmapStages = generateLearningRoadmap(
      topMatch.jobTitle,
      topMatch.missingTechnicalSkills,
      topMatch.missingSoftSkills,
      parsed.technicalSkills
    );
    db.prepare(`
      INSERT INTO learning_roadmaps (user_id, resume_id, target_role, stages_json, completed_milestones_json)
      VALUES (?, ?, ?, ?, '[]')
    `).run(userId, resumeId, topMatch.jobTitle, JSON.stringify(roadmapStages));
  }

  return { userId, resumeId };
}

export async function ensureDemoData(): Promise<void> {
  const existingUsers = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (existingUsers.count > 0) return;

  // 1. Demo Candidate (Aarav Sharma)
  const aarav = await seedCandidateWithResume({
    email: 'aarav.sharma@careerai.demo',
    username: 'aarav_sharma',
    fullName: 'Aarav Sharma',
    isDemo: true,
    shareWithRecruiters: true,
    headline: 'MCA Final-Year Candidate · Python & Django Backend Developer',
    location: 'Bengaluru, India',
    degree: 'Master of Computer Applications (MCA)',
    expYears: 0.5,
    filename: 'Aarav_Sharma_MCA_Resume.pdf',
    resumeLines: [
      'Aarav Sharma',
      'aarav.sharma@careerai.demo | +91 98450 22190 | Bengaluru, India',
      'SUMMARY',
      'Final-year MCA student passionate about backend systems, Python, Django REST APIs, SQL databases, and applied machine learning.',
      'EDUCATION',
      'Master of Computer Applications (MCA) - RV College of Engineering (2024 - 2026) - 8.9 CGPA',
      'Bachelor of Computer Applications (BCA) - Bangalore University (2021 - 2024) - 8.6 CGPA',
      'TECHNICAL SKILLS',
      'Python, OOP, Django, Django REST Framework, Flask, SQL, PostgreSQL, SQLite, HTML5, CSS3, JavaScript, Git, REST API, Pandas, Scikit-learn',
      'SOFT SKILLS',
      'Problem Solving, Communication, Teamwork, Time Management, Analytical Thinking',
      'PROJECTS',
      'Smart Campus Inventory Portal - Built with Python, Django, PostgreSQL, and Bootstrap 5; reduced manual stock audits by 40%.',
      'Student Placement Tracker API - Designed REST API endpoints using Django REST Framework and Git version control for 350+ records.',
      'EXPERIENCE',
      'Backend Engineering Intern - NexaCloud Labs (May 2025 - Oct 2025) - Implemented Python API endpoints, SQL queries, and automated Pytest suites.',
      'CERTIFICATIONS',
      'Python for Data Science and Web Development - Coursera (2025)',
    ],
  });

  // 2. Shared Opt-In Candidate #2 (Ananya Verma - ML Engineer profile)
  const ananya = await seedCandidateWithResume({
    email: 'ananya.verma@careerai.demo',
    username: 'ananya_verma',
    fullName: 'Ananya Verma',
    isDemo: false,
    shareWithRecruiters: true,
    headline: 'MCA Graduate · Applied ML & NLP Engineer',
    location: 'Pune, India',
    degree: 'Master of Computer Applications (MCA)',
    expYears: 1,
    filename: 'Ananya_Verma_ML_Resume.pdf',
    resumeLines: [
      'Ananya Verma',
      'ananya.verma@careerai.demo | +91 97654 11820 | Pune, India',
      'EDUCATION',
      'Master of Computer Applications (MCA) - Pune Institute of Computer Technology (2023 - 2025)',
      'SKILLS',
      'Python, Machine Learning, Deep Learning, Scikit-learn, TensorFlow, Keras, NLP, Pandas, NumPy, Matplotlib, SQL, Git, Research, Analytical Thinking, Problem Solving',
      'PROJECTS',
      'Clinical Document Classifier - Trained TF-IDF and Neural Network models achieving 91% validation accuracy across 5 medical note classes.',
      'Customer Churn Predictor - Built Scikit-learn pipelines and feature engineering workflows on 12,000+ rows.',
      'EXPERIENCE',
      'Data Science Intern - FinMetrics Analytics (Jan 2025 - Jun 2025) - Developed NLP keyword extraction and Python ETL pipelines.',
      'CERTIFICATIONS',
      'Deep Learning Specialization - DeepLearning.AI (2025)',
    ],
  });

  // 3. Shared Opt-In Candidate #3 (Rohan Kulkarni - Full-Stack Web Developer)
  await seedCandidateWithResume({
    email: 'rohan.kulkarni@careerai.demo',
    username: 'rohan_kulkarni',
    fullName: 'Rohan Kulkarni',
    isDemo: false,
    shareWithRecruiters: true,
    headline: 'Frontend & React TypeScript Developer',
    location: 'Hyderabad, India',
    degree: 'B.Tech Computer Science',
    expYears: 1.5,
    filename: 'Rohan_Kulkarni_WebDev.pdf',
    resumeLines: [
      'Rohan Kulkarni',
      'rohan.kulkarni@careerai.demo | +91 91234 77610 | Hyderabad, India',
      'EDUCATION',
      'B.Tech in Computer Science and Engineering - JNTU Hyderabad (2020 - 2024)',
      'SKILLS',
      'HTML5, CSS3, JavaScript, TypeScript, React, Tailwind CSS, Node.js, REST API, SQL, Git, Figma, Attention to Detail, Collaboration, Communication',
      'PROJECTS',
      'Real-Time Task Workspace - Built responsive React + TypeScript application with Node.js REST APIs and Tailwind CSS.',
      'Accessible Component Library - Designed WCAG AA compliant UI primitives and documentation.',
      'EXPERIENCE',
      'Junior Web Developer - Orbit Digital (Jul 2024 - Present) - Built customer-facing React dashboards and improved Lighthouse performance by 28%.',
    ],
  });

  // 4. Demo Recruiter (Priya Nair)
  const recruiterPwHash = hashPassword(crypto.randomBytes(24).toString('hex'));
  const recRes = db.prepare(`
    INSERT INTO users (email, username, password_hash, role, full_name, is_demo)
    VALUES ('priya.nair@talentcorp.demo', 'priya_recruiter', ?, 'recruiter', 'Priya Nair', 1)
  `).run(recruiterPwHash);
  const recruiterId = Number(recRes.lastInsertRowid);

  db.prepare(`
    INSERT INTO recruiter_profiles (user_id, company_name, designation, industry, website)
    VALUES (?, 'Meridian Software Systems', 'Lead Technical Recruiter', 'Enterprise Cloud & AI', 'https://meridiansystems.example')
  `).run(recruiterId);

  // Add a custom recruiter job opening & shortlist Aarav + Ananya
  const customJobRes = db.prepare(`
    INSERT INTO job_descriptions (
      created_by_user_id, title, company, category, experience_level,
      description, required_technical_skills_json, required_soft_skills_json, is_system_role
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
  `).run(
    recruiterId,
    'Junior Python & AI Engineer',
    'Meridian Software Systems',
    'Python Developer',
    '0–2 Years',
    'Join our platform engineering squad building Django REST APIs, PostgreSQL data services, and Scikit-learn classification pipelines.',
    JSON.stringify(['Python', 'Django', 'Django REST Framework', 'PostgreSQL', 'SQL', 'Scikit-learn', 'Git', 'Docker']),
    JSON.stringify(['Problem Solving', 'Communication', 'Analytical Thinking'])
  );
  const customJobId = Number(customJobRes.lastInsertRowid);

  db.prepare(`
    INSERT INTO shortlisted_candidates (recruiter_id, candidate_user_id, resume_id, job_id, match_score, notes, status)
    VALUES (?, ?, ?, ?, 84, 'Strong MCA academic profile with Django REST & Pytest internship experience.', 'interview')
  `).run(recruiterId, aarav.userId, aarav.resumeId, customJobId);

  db.prepare(`
    INSERT INTO shortlisted_candidates (recruiter_id, candidate_user_id, resume_id, job_id, match_score, notes, status)
    VALUES (?, ?, ?, ?, 76, 'Solid ML & Python foundations; evaluate Django backend readiness.', 'shortlisted')
  `).run(recruiterId, ananya.userId, ananya.resumeId, customJobId);
}
