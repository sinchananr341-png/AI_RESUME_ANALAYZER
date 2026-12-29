import PDFDocument from 'pdfkit';
import { SKILL_TAXONOMY } from './resumeParser.ts';
import { CAREER_CATEGORIES, MODEL_FEATURE_SKILLS } from './mlEngine.ts';

export function buildProjectDocsPdfBuffer(): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      margin: 48,
      size: 'A4',
      bufferPages: true,
      info: {
        Title: 'CareerAI — Complete Project Documentation & Architecture Guide',
        Author: 'CareerAI Platform',
        Subject: 'AI Resume Analyzer and Career Matcher (Concepts, Architecture, ML & API Reference)',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const navy = '#0F172A';
    const slate = '#475569';
    const bodyText = '#1E293B';
    const indigo = '#2563EB';
    const border = '#CBD5E1';
    const softBg = '#F8FAFC';
    const pageWidth = doc.page.width - 96; // 48px left & right margins

    const techCount = SKILL_TAXONOMY.filter((s) => s.type === 'technical').length;
    const softCount = SKILL_TAXONOMY.filter((s) => s.type === 'soft').length;

    const ensureSpace = (needed = 90) => {
      if (doc.y + needed > doc.page.height - 60) {
        doc.addPage();
      }
    };

    const drawBanner = () => {
      doc.rect(0, 0, doc.page.width, 98).fill(navy);
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(22).text('CareerAI', 48, 24);
      doc
        .font('Helvetica')
        .fontSize(10.5)
        .fillColor('#93C5FD')
        .text('Your Resume. Your Skills. Your Future.  —  Complete Project & Architecture Guide', 48, 52);
      doc
        .fontSize(8.5)
        .fillColor('#CBD5E1')
        .text(`Generated: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}`, 48, 70);
      doc.y = 116;
      doc.fillColor(bodyText);
    };

    const sectionTitle = (num: string, title: string) => {
      ensureSpace(75);
      doc.moveDown(0.75);
      doc.font('Helvetica-Bold').fontSize(13.5).fillColor(navy).text(`${num}. ${title}`);
      doc.moveTo(48, doc.y + 3).lineTo(48 + pageWidth, doc.y + 3).strokeColor(indigo).lineWidth(1.1).stroke();
      doc.moveDown(0.55);
      doc.font('Helvetica').fontSize(9.8).fillColor(bodyText);
    };

    const subTitle = (title: string) => {
      ensureSpace(45);
      doc.moveDown(0.35);
      doc.font('Helvetica-Bold').fontSize(10.8).fillColor(navy).text(title);
      doc.moveDown(0.15);
      doc.font('Helvetica').fontSize(9.5).fillColor(bodyText);
    };

    const bullet = (lead: string, text: string) => {
      ensureSpace(26);
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor(navy).text(`• ${lead}: `, {
        indent: 8,
        continued: true,
      });
      doc.font('Helvetica').fillColor(bodyText).text(text, { lineGap: 2 });
    };

    const paragraph = (text: string) => {
      ensureSpace(34);
      doc.font('Helvetica').fontSize(9.6).fillColor(bodyText).text(text, { lineGap: 2.5 });
      doc.moveDown(0.25);
    };

    const formulaBox = (label: string, formula: string, note?: string) => {
      doc.font('Courier').fontSize(8.6);
      const formulaH = doc.heightOfString(formula, { width: pageWidth - 20 });
      doc.font('Helvetica').fontSize(8.2);
      const noteH = note ? doc.heightOfString(note, { width: pageWidth - 20 }) + 6 : 0;
      const boxHeight = 24 + formulaH + noteH + 8;

      ensureSpace(boxHeight + 12);
      const startY = doc.y + 2;
      doc.roundedRect(48, startY, pageWidth, boxHeight, 5).fillAndStroke(softBg, border);
      doc.font('Helvetica-Bold').fontSize(8.8).fillColor(indigo).text(label, 58, startY + 7);
      doc.font('Courier').fontSize(8.6).fillColor(navy).text(formula, 58, startY + 20, { width: pageWidth - 20 });
      if (note) {
        doc
          .font('Helvetica')
          .fontSize(8.2)
          .fillColor(slate)
          .text(note, 58, startY + 22 + formulaH + 4, { width: pageWidth - 20 });
      }
      doc.y = startY + boxHeight + 8;
      doc.fillColor(bodyText);
    };

    drawBanner();

    // 1. PROJECT OVERVIEW & GOALS
    sectionTitle('1', 'Project Overview & Core Vision');
    paragraph(
      'CareerAI ("Your Resume. Your Skills. Your Future.") is an MCA-level AI Resume Analyzer and Career Matcher web platform. It helps students, fresh graduates, job seekers, and technical recruiters transform unstructured PDF resumes into measurable skill profiles, job compatibility scores, career predictions, personalized learning roadmaps, and AI-powered mock interviews.'
    );
    bullet(
      'Candidate Workspace',
      '10 modules: Dashboard, Upload Resume (plus Job Description Upload/Paste), Resume Analysis, Job Matching, AI Mock Interview (Easy / Medium / Hard), Career Recommendations, Skill Gap Analysis, Learning Roadmap (Reading + Multi-Platform Video), Analysis History, and Profile with opt-in recruiter sharing.'
    );
    bullet(
      'Recruiter Workspace',
      'Dedicated Dashboard, Candidate Matcher (strictly opt-in candidates ranked by TF-IDF + Skill Coverage compatibility), Job Descriptions manager, Shortlisted Candidates pipeline (shortlisted / reviewed / interview), and Recruiter Profile.'
    );
    bullet(
      'Academic Fidelity + Live Execution',
      'Runs live inside a single unified Node.js + Express + SQLite + React application on port 3000 while also providing a complete local Python/Django + Scikit-learn + TensorFlow/Keras + PyMuPDF project in /django_reference/.'
    );

    // 2. COMPLETE TECHNOLOGY STACK
    sectionTitle('2', 'Technology Stack (What We Use)');
    subTitle('2.1 Live Web Runtime (Active Application)');
    bullet('Frontend Framework', 'React 19.0.1, TypeScript 7.0.2, Vite 8.3.0, Lucide React icons.');
    bullet('Styling & Charts', 'Tailwind CSS 4.3.3 (@tailwindcss/vite) with responsive dark-navy SaaS layout; Chart.js 4.6.3 (react-chartjs-2) for Radar skill maps, Bar compatibility comparisons, Doughnut match distributions, and Quality trend charts.');
    bullet('Backend Server', 'Node.js v22, Express 4.21.2 (TypeScript via tsx), Multer 2.5.0 (in-memory PDF/TXT upload handling enforced at a 5 MB max file limit).');
    bullet('Database Engine', 'Native Node.js SQLite (node:sqlite DatabaseSync) persisted to data/careerai.sqlite with WAL journaling and strict FOREIGN KEY cascades across 12 normalized tables.');
    bullet('PDF Processing & Reporting', 'pdfjs-dist 6.5.438 (legacy server build) for multi-page PDF text extraction; PDFKit 0.21.0 for generating downloadable Resume Analysis PDFs, Mock Interview Q&A PDFs, and this Documentation PDF.');
    bullet('Generative AI (Mock Interview)', 'Google @google/genai SDK (v2.4.0) Interactions API (ai.interactions.create) running server-side with structured JSON schemas and multi-model 503 failover.');

    subTitle('2.2 Academic Python & Django Reference Stack (/django_reference/)');
    bullet('Web & ORM', 'Python 3, Django 5, Django ORM with SQLite, Bootstrap 5 + Chart.js templates.');
    bullet('NLP & PDF Extraction', 'PyMuPDF (fitz) for PDF parsing, NLTK / spaCy tokenization, Scikit-learn TfidfVectorizer and cosine_similarity.');
    bullet('Machine Learning', 'Scikit-learn DecisionTreeClassifier + TensorFlow/Keras Sequential MLP neural network persisted and evaluated via train_models.py.');

    // 3. CORE CONCEPTS & MATHEMATICAL ALGORITHMS
    sectionTitle('3', 'Core Concepts, NLP & Machine Learning Algorithms');

    subTitle('3.1 PDF Text Extraction & Non-Fabricating Resume Parser (server/resumeParser.ts)');
    paragraph(
      `Every uploaded file is validated for .pdf extension, %PDF- magic bytes, non-zero size, and 5 MB limit. pdfjs-dist extracts text page-by-page without relying on external OCR. Contact details (email, 10–15 digit phone, top-line candidate name) and sections (Education, Projects, Certifications, Experience) are parsed via structured section regexes. Missing fields remain null/empty and are shown honestly as "Not provided" — CareerAI never fabricates missing resume facts.`
    );
    bullet(
      'Skill Taxonomy',
      `${SKILL_TAXONOMY.length} canonical skills (${techCount} technical skills covering languages, web frameworks, databases, ML/DS, QA testing, DevOps, and UI/UX; ${softCount} soft skills) matched using boundary-safe regexes and alias dictionaries plus contextual confidence weights (0.78–0.98).`
    );
    formulaBox(
      'Weighted Resume Quality Score (0–100)',
      'Quality = 0.22*Completeness + 0.28*Technical + 0.10*Soft + 0.18*Projects + 0.12*Experience + 0.06*Education + 0.04*Certs',
      'Explicitly labeled as structural quality & skill documentation completeness — NOT a hiring probability.'
    );

    subTitle('3.2 NLP Job Compatibility Engine: TF-IDF & Cosine Similarity (server/nlpMatcher.ts)');
    paragraph(
      'To match a resume against built-in benchmark roles, recruiter postings, or candidate-uploaded job descriptions (.pdf, .txt, or pasted text), CareerAI combines lexical vector similarity with explicit skill requirement coverage:'
    );
    bullet('Tokenization & Stopword Filtering', 'Lowercases text, retains technical symbols (+, #, .), removes English stopwords, and tokenizes terms of length >= 2.');
    bullet('TF-IDF Weighting', 'Computes normalized term frequency (count / docLength) multiplied by smoothed inverse document frequency ln((1 + N) / (1 + df)) + 1 across the resume and all active job documents.');
    formulaBox(
      'Job Compatibility Blending Formula',
      'Compatibility% = round( 0.45 * min(100, cosineSim * 135) + 0.55 * (matchedRequiredSkills / totalRequiredSkills * 100) )',
      'Produces deterministic matched skills, missing technical/soft skill gaps, and ranked priority skills.'
    );

    subTitle('3.3 Dual Machine Learning Career Classifiers (server/mlEngine.ts)');
    paragraph(
      `CareerAI trains and evaluates two distinct classifiers across ${CAREER_CATEGORIES.length} career categories (${CAREER_CATEGORIES.join(', ')}). A deterministic Mulberry32 PRNG synthesizes 640 labeled candidate profiles (80 per role) across ${MODEL_FEATURE_SKILLS.length + 2} input features (${MODEL_FEATURE_SKILLS.length} binary skill flags + normalized project richness + education tier), split using stratified 80/20 sampling (512 train / 128 test).`
    );
    bullet(
      'Model 1 — CART Decision Tree',
      'Recursive binary splitter minimizing Gini impurity across binary skill thresholds (0.5) and continuous project/education thresholds (0.55, 0.75) up to maxDepth=9, providing an interpretable baseline prediction.'
    );
    bullet(
      'Model 2 — Artificial Neural Network (MLP)',
      `4-layer feed-forward network (${MODEL_FEATURE_SKILLS.length + 2} -> 32 ReLU -> 16 ReLU -> 8 Softmax) with He weight initialization, Cross-Entropy loss, L2 regularization (lambda = 0.0005), learning rate 0.035, trained for 45 SGD epochs with exact backpropagation gradients.`
    );
    bullet(
      'Evaluation & Transparency',
      'Both models compute held-out Accuracy, macro Precision, Recall, and F1-Score plus per-class breakdowns, displayed alongside an explicit synthetic-dataset notice in Career Recommendations.'
    );

    subTitle('3.4 Personalized Learning Roadmap & Multi-Platform Materials');
    paragraph(
      'Using missing technical and soft skills for a chosen role, generateLearningRoadmap() builds a 4-stage progression: (1) Core Technical Foundations, (2) Applied Stack & Tooling, (3) Portfolio Project & Engineering Workflow, and (4) Interview Readiness & Soft Skills. Every milestone stores interactive completion state in SQLite and links directly to Sources to Read (Official Docs, MDN, Real Python, TutorialsPoint, Kaggle Learn) and 4 Video Platforms (YouTube, freeCodeCamp/Kaggle, Coursera, edX).'
    );

    subTitle('3.5 AI Mock Interview (3 Difficulty Levels + Failover)');
    paragraph(
      'Tailored strictly to a selected Resume + Job Description pair, the Mock Interview module uses Gemini via @google/genai (ai.interactions.create, store: false, structured JSON schema output). Users choose Easy (fundamentals), Medium (applied engineering), or Hard (architecture, scaling & edge cases) plus focus mode (Mixed, Technical, Behavioral). Each session generates 5 targeted questions alongside a model-generated "Right Way to Answer" (idealAnswer), evaluates written responses on a 0–10 rubric with strengths and improvements, and exports a downloadable Questions & Right Way to Answer PDF.'
    );
    bullet(
      'Transient 503 Resilience',
      'Calls use gemini-helium (low thinking level) first with exponential retry and automatic failover across gemini-3.5-flash-lite and gemini-4-hydrogen if a model experiences temporary high demand.'
    );

    // 4. DATABASE ARCHITECTURE
    sectionTitle('4', 'SQLite Database Schema (12 Relational Tables)');
    paragraph('All persistent state is stored in data/careerai.sqlite using normalized tables and cascading foreign keys:');
    bullet('users & user_profiles / recruiter_profiles', 'Role-segregated accounts (candidate / recruiter), scrypt password hashes, candidate headline/degree/experience, share_with_recruiters privacy flag, and recruiter organization details.');
    bullet('resumes & extracted_skills', 'Uploaded PDF file metadata, extracted raw text, parsed contact/education/project/cert/experience JSON arrays, and confidence-scored technical/soft skill rows.');
    bullet('resume_analyses & career_predictions', 'Historical quality sub-scores, strengths, missing info, keyword frequencies, plus ANN & Decision Tree career predictions with top-3 probabilities.');
    bullet('job_descriptions & skill_gaps', '8 seeded benchmark roles, recruiter postings, candidate-uploaded/pasted JDs, and saved match/gap audit records.');
    bullet('learning_roadmaps & shortlisted_candidates & mock_interviews', '4-stage skill roadmaps with completed milestone checklists, recruiter candidate pipeline statuses/notes, and Easy/Medium/Hard AI interview Q&A transcripts.');

    // 5. API ARCHITECTURE & MODULES
    sectionTitle('5', 'Backend REST API Endpoints (Express + TSX)');
    bullet('Authentication & Profile (/api/auth/*, /api/profile)', 'POST register, POST login, POST demo (instant seeded Candidate/Recruiter demo login), GET me, PUT profile.');
    bullet('Resumes & Reports (/api/resumes/*, /api/reports/*)', 'GET list, POST upload (multipart PDF, auto-parse + analyze + ML predict), POST :id/analyze, DELETE :id, GET :id/pdf.');
    bullet('Jobs, Matching & ML (/api/jobs/*, /api/match, /api/career/*)', 'GET jobs, POST /api/jobs/upload (candidate/recruiter PDF/TXT/text JD uploader), POST /api/jobs (recruiter role), DELETE /api/jobs/:id, POST /api/match, GET model-metrics, POST retrain.');
    bullet('Roadmap & Dashboard (/api/dashboard, /api/roadmap/*)', 'GET dashboard KPIs, GET roadmap, POST roadmap/generate, PATCH roadmap/:id/milestone.');
    bullet('AI Mock Interview (/api/mock-interview/*)', 'GET sessions, POST start (difficulty + focus + resume + JD), POST :id/answer, GET :id/pdf, DELETE :id.');
    bullet('Recruiter Pipeline (/api/recruiter/*)', 'GET candidates (opt-in only), GET/POST/PATCH/DELETE shortlist.');
    bullet('Project Documentation (/api/project-docs/pdf)', 'Public GET endpoint generating and serving this complete PDF guide.');

    // 6. SECURITY & RESPONSIBLE AI SAFEGUARDS
    sectionTitle('6', 'Security Architecture & Responsible AI Safeguards');
    bullet('Password Hashing', 'Per-user 16-byte random salt + 64-byte crypto.scryptSync hash compared via constant-time crypto.timingSafeEqual; enforces 8+ chars with uppercase, lowercase, and numeric complexity.');
    bullet('Stateless Auth & Zero Secret Exposure', 'HMAC-SHA256 signed Bearer tokens (7-day expiry) kept in React memory only (not localStorage). GEMINI_API_KEY lives strictly on the server process and is never exposed to browser code.');
    bullet('File & Path Traversal Defense', 'UUID-prefixed filenames sanitized and confined to data/uploads via path.resolve prefix checks.');
    bullet('Candidate Privacy Consent', 'Recruiters can view and shortlist ONLY candidates who explicitly turn on "Share profile with recruiters" in Profile settings.');
    bullet('Honest Scoring & No Fabrication', 'Resume parser never invents missing contact/education/experience items; Resume Quality Score does not claim hiring odds; ML career classifier clearly discloses its synthetic 640-profile training basis.');

    // 7. VS CODE & LOCAL SETUP GUIDE
    sectionTitle('7', 'Running the Project Locally (VS Code)');
    subTitle('7.1 Full-Stack Web App (Node.js + React + SQLite)');
    bullet('Prerequisites', 'Node.js v22+ (required for built-in node:sqlite) and optional GEMINI_API_KEY in .env for AI Mock Interview.');
    bullet('Commands', 'Run npm install, then npm run dev to start Express + Vite on http://localhost:3000. Run npm run build for production dist/ compilation.');

    subTitle('7.2 Academic Python / Django Reference (/django_reference/)');
    bullet('Setup & Training', 'Create a Python virtual environment, install django_reference/requirements.txt (Django, PyMuPDF, Scikit-learn, TensorFlow/Keras, NLTK), run migrate, seed_jobs.py, and train_models.py, then launch python manage.py runserver.');

    // Add page footers cleanly without triggering automatic bottom-margin page breaks
    const pageRange = doc.bufferedPageRange();
    for (let i = 0; i < pageRange.count; i++) {
      doc.switchToPage(i);
      const prevBottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(slate)
        .text(
          `CareerAI — Complete Project Documentation   |   Page ${i + 1} of ${pageRange.count}`,
          48,
          doc.page.height - 32,
          { align: 'center', width: pageWidth, lineBreak: false }
        );
      doc.page.margins.bottom = prevBottom;
    }

    doc.end();
  });
}
