import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const DB_PATH = path.resolve(DATA_DIR, 'careerai.sqlite');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('candidate', 'recruiter')),
      full_name TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_profiles (
      user_id INTEGER PRIMARY KEY,
      phone TEXT DEFAULT '',
      headline TEXT DEFAULT '',
      location TEXT DEFAULT '',
      degree TEXT DEFAULT '',
      experience_years REAL DEFAULT 0,
      share_with_recruiters INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS recruiter_profiles (
      user_id INTEGER PRIMARY KEY,
      company_name TEXT DEFAULT '',
      designation TEXT DEFAULT '',
      industry TEXT DEFAULT '',
      website TEXT DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS resumes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      filename TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      extracted_text TEXT NOT NULL,
      word_count INTEGER NOT NULL DEFAULT 0,
      candidate_name TEXT,
      email TEXT,
      phone TEXT,
      education_json TEXT NOT NULL DEFAULT '[]',
      projects_json TEXT NOT NULL DEFAULT '[]',
      certifications_json TEXT NOT NULL DEFAULT '[]',
      experience_json TEXT NOT NULL DEFAULT '[]',
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS extracted_skills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resume_id INTEGER NOT NULL,
      skill_name TEXT NOT NULL,
      skill_type TEXT NOT NULL CHECK(skill_type IN ('technical', 'soft')),
      confidence REAL NOT NULL DEFAULT 1.0,
      FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS job_descriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_by_user_id INTEGER,
      title TEXT NOT NULL,
      company TEXT NOT NULL,
      category TEXT NOT NULL,
      experience_level TEXT NOT NULL,
      description TEXT NOT NULL,
      required_technical_skills_json TEXT NOT NULL,
      required_soft_skills_json TEXT NOT NULL,
      is_system_role INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS resume_analyses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resume_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      quality_score REAL NOT NULL,
      completeness_score REAL NOT NULL,
      technical_score REAL NOT NULL,
      soft_skill_score REAL NOT NULL,
      project_score REAL NOT NULL,
      experience_score REAL NOT NULL,
      education_score REAL NOT NULL,
      certifications_score REAL NOT NULL,
      strengths_json TEXT NOT NULL,
      missing_info_json TEXT NOT NULL,
      suggestions_json TEXT NOT NULL,
      keywords_json TEXT NOT NULL,
      analyzed_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS career_predictions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resume_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      predicted_role TEXT NOT NULL,
      confidence REAL NOT NULL,
      model_used TEXT NOT NULL DEFAULT 'ANN',
      top_three_json TEXT NOT NULL,
      supporting_skills_json TEXT NOT NULL,
      dt_prediction TEXT NOT NULL,
      ann_prediction TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS skill_gaps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resume_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      job_id INTEGER NOT NULL,
      job_title TEXT NOT NULL,
      matched_skills_json TEXT NOT NULL,
      missing_technical_json TEXT NOT NULL,
      missing_soft_json TEXT NOT NULL,
      coverage_pct REAL NOT NULL,
      compatibility_pct REAL NOT NULL,
      priority_skills_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (job_id) REFERENCES job_descriptions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS learning_roadmaps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      resume_id INTEGER,
      target_role TEXT NOT NULL,
      stages_json TEXT NOT NULL,
      completed_milestones_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS shortlisted_candidates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recruiter_id INTEGER NOT NULL,
      candidate_user_id INTEGER NOT NULL,
      resume_id INTEGER NOT NULL,
      job_id INTEGER NOT NULL,
      match_score REAL NOT NULL,
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'shortlisted' CHECK(status IN ('shortlisted', 'reviewed', 'interview')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(recruiter_id, resume_id, job_id),
      FOREIGN KEY (recruiter_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (candidate_user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE CASCADE,
      FOREIGN KEY (job_id) REFERENCES job_descriptions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS mock_interviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      resume_id INTEGER NOT NULL,
      job_id INTEGER NOT NULL,
      job_title TEXT NOT NULL,
      focus_mode TEXT NOT NULL DEFAULT 'mixed',
      difficulty TEXT NOT NULL DEFAULT 'medium',
      questions_json TEXT NOT NULL,
      answers_json TEXT NOT NULL DEFAULT '[]',
      overall_score REAL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE CASCADE,
      FOREIGN KEY (job_id) REFERENCES job_descriptions(id) ON DELETE CASCADE
    );
  `);

  // Safe migration for existing databases created before difficulty levels
  const mockCols = db.prepare(`PRAGMA table_info(mock_interviews)`).all() as Array<{ name: string }>;
  if (!mockCols.some((c) => c.name === 'difficulty')) {
    db.exec(`ALTER TABLE mock_interviews ADD COLUMN difficulty TEXT NOT NULL DEFAULT 'medium'`);
  }

  seedSystemJobRoles();
}

function seedSystemJobRoles(): void {
  const existingCount = db
    .prepare('SELECT COUNT(*) as count FROM job_descriptions WHERE is_system_role = 1')
    .get() as { count: number };

  if (existingCount.count > 0) return;

  const roles = [
    {
      title: 'Python Developer',
      company: 'CareerAI Benchmark Role',
      category: 'Python Developer',
      experience_level: '0–3 Years',
      description:
        'Design, build, and maintain scalable Python backend services, RESTful APIs, automated data pipelines, and clean modular libraries with unit testing, relational databases, and Git workflows.',
      required_technical: ['Python', 'OOP', 'REST API', 'SQL', 'PostgreSQL', 'Git', 'Docker', 'Pytest', 'Flask', 'FastAPI'],
      required_soft: ['Problem Solving', 'Communication', 'Teamwork', 'Analytical Thinking'],
    },
    {
      title: 'Web Developer',
      company: 'CareerAI Benchmark Role',
      category: 'Web Developer',
      experience_level: '0–3 Years',
      description:
        'Build responsive, accessible web applications using HTML5, CSS3, modern JavaScript/TypeScript, React, RESTful integration, state management, and cross-browser performance optimization.',
      required_technical: ['HTML5', 'CSS3', 'JavaScript', 'TypeScript', 'React', 'Node.js', 'REST API', 'Git', 'Tailwind CSS', 'SQL'],
      required_soft: ['Attention to Detail', 'Communication', 'Collaboration', 'Adaptability'],
    },
    {
      title: 'Django Developer',
      company: 'CareerAI Benchmark Role',
      category: 'Django Developer',
      experience_level: '0–3 Years',
      description:
        'Architect full-stack web applications and APIs using Python, Django, Django REST Framework, ORM optimization, authentication, PostgreSQL, Celery task queues, and secure deployment.',
      required_technical: ['Python', 'Django', 'Django REST Framework', 'PostgreSQL', 'SQL', 'HTML5', 'CSS3', 'JavaScript', 'Git', 'Docker'],
      required_soft: ['Problem Solving', 'Ownership', 'Documentation', 'Time Management'],
    },
    {
      title: 'Data Analyst',
      company: 'CareerAI Benchmark Role',
      category: 'Data Analyst',
      experience_level: '0–3 Years',
      description:
        'Transform raw operational and product datasets into actionable KPIs and executive dashboards using SQL, Python, Pandas, NumPy, Excel, Tableau/Power BI, and statistical hypothesis testing.',
      required_technical: ['SQL', 'Python', 'Pandas', 'NumPy', 'Excel', 'Power BI', 'Tableau', 'Statistics', 'Data Visualization', 'Matplotlib'],
      required_soft: ['Analytical Thinking', 'Communication', 'Storytelling', 'Attention to Detail'],
    },
    {
      title: 'Software Tester',
      company: 'CareerAI Benchmark Role',
      category: 'Software Tester',
      experience_level: '0–3 Years',
      description:
        'Ensure software quality through test planning, manual exploratory testing, Selenium/Playwright automation scripts, API testing with Postman, defect lifecycle tracking in Jira, and CI verification.',
      required_technical: ['Manual Testing', 'Selenium', 'Pytest', 'API Testing', 'Postman', 'SQL', 'Jira', 'Git', 'Java', 'Python'],
      required_soft: ['Attention to Detail', 'Critical Thinking', 'Communication', 'Patience'],
    },
    {
      title: 'Java Developer',
      company: 'CareerAI Benchmark Role',
      category: 'Java Developer',
      experience_level: '0–3 Years',
      description:
        'Develop enterprise-grade backend microservices in Core Java, Spring Boot, Hibernate/JPA, REST APIs, relational databases, Maven/Gradle build pipelines, and JUnit automated testing.',
      required_technical: ['Java', 'Spring Boot', 'Hibernate', 'SQL', 'MySQL', 'REST API', 'OOP', 'Git', 'Maven', 'JUnit'],
      required_soft: ['Problem Solving', 'Teamwork', 'Analytical Thinking', 'Accountability'],
    },
    {
      title: 'UI/UX Designer',
      company: 'CareerAI Benchmark Role',
      category: 'UI/UX Designer',
      experience_level: '0–3 Years',
      description:
        'Craft intuitive user journeys, wireframes, interactive prototypes, and accessible design systems using Figma, usability testing, information architecture, typography, and frontend handoff.',
      required_technical: ['Figma', 'Wireframing', 'Prototyping', 'User Research', 'Design Systems', 'HTML5', 'CSS3', 'Accessibility', 'Typography', 'Usability Testing'],
      required_soft: ['Empathy', 'Communication', 'Creativity', 'Collaboration'],
    },
    {
      title: 'Machine Learning Engineer',
      company: 'CareerAI Benchmark Role',
      category: 'Machine Learning Engineer',
      experience_level: '0–3 Years',
      description:
        'Design, train, and deploy supervised and deep learning models using Python, Scikit-learn, TensorFlow/Keras, PyTorch, NLP pipelines, feature engineering, TF-IDF, and model evaluation.',
      required_technical: ['Python', 'Machine Learning', 'Scikit-learn', 'TensorFlow', 'Keras', 'NLP', 'Pandas', 'NumPy', 'SQL', 'Deep Learning'],
      required_soft: ['Analytical Thinking', 'Problem Solving', 'Research', 'Communication'],
    },
  ];

  const insertStmt = db.prepare(`
    INSERT INTO job_descriptions (
      created_by_user_id, title, company, category, experience_level,
      description, required_technical_skills_json, required_soft_skills_json, is_system_role
    ) VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  for (const role of roles) {
    insertStmt.run(
      role.title,
      role.company,
      role.category,
      role.experience_level,
      role.description,
      JSON.stringify(role.required_technical),
      JSON.stringify(role.required_soft)
    );
  }
}
