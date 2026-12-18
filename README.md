# CareerAI — AI Resume Analyzer and Career Matcher

> **Tagline:** *"Your Resume. Your Skills. Your Future."*

CareerAI is a full-stack SaaS application designed for students, graduates, job seekers, and technical recruiters. It parses uploaded PDF resumes, evaluates structural quality separately from job compatibility, compares candidates against job descriptions using **TF-IDF Vectorization & Cosine Similarity**, predicts suitable career paths using both a **CART Decision Tree** and a **Multi-Layer Perceptron Artificial Neural Network (ANN)**, visualizes skill gaps, generates 4-stage learning roadmaps, and exports downloadable PDF reports.

---

## Runtime Architecture Note

This workspace runs a live full-stack **Node.js (v22) + Express + TypeScript + React + SQLite** application on **port 3000**, because the hosted preview container does not include Python `pip`, `Django`, `Scikit-learn`, `TensorFlow`, or `PyMuPDF` packages.

To fulfill both live cloud preview execution **and** MCA academic Python/Django submission requirements:

1. **Live Working Web Application (`/server.ts`, `/server/*`, `/src/*`)** — 100% functional end-to-end runtime with:
   - **SQLite Database (`node:sqlite`)** storing all 11 relational tables (`users`, `user_profiles`, `recruiter_profiles`, `resumes`, `extracted_skills`, `job_descriptions`, `resume_analyses`, `career_predictions`, `skill_gaps`, `learning_roadmaps`, `shortlisted_candidates`) in `/data/careerai.sqlite`.
   - **PDF Text Extraction (`pdfjs-dist`)** validating PDF headers, 5 MB upload limits, empty/unreadable files, and parsing candidate fields strictly without fabrication (missing fields display `"Not provided"`).
   - **TF-IDF & Cosine Similarity Engine (`/server/nlpMatcher.ts`)** computing real document vectors and skill coverage across 8 benchmark roles plus custom recruiter roles.
   - **Real ML Training & Inference (`/server/mlEngine.ts`)** generating a 640-sample labeled synthetic dataset (`/data/synthetic_career_dataset.json`), running an 80/20 stratified split, training a **CART Decision Tree** and a **Backpropagation ANN (`Input -> 32 ReLU -> 16 ReLU -> 8 Softmax`)**, persisting weights to `/data/trained_models.json`, and reporting held-out test Accuracy, Precision, Recall, and F1-Score.
   - **Chart.js Interactive Visualizations (`/src/components/Charts.tsx`)** and **PDF Report Export (`pdfkit` at `/api/reports/:resumeId/pdf`)**.
2. **Python / Django + TensorFlow Reference Package (`/django_reference/`)** — Complete Django ORM models (`models.py`), `PyMuPDF` + `Scikit-learn` + `TensorFlow/Keras` training pipeline (`ml_pipeline.py`), and `requirements.txt` for local Python virtual environment demonstration.

---

## Project Directory Structure

```text
├── server.ts                       # Express API + Vite SSR/SPA middleware (port 3000)
├── server/
│   ├── db.ts                       # 11-table SQLite schema & system job role seeder
│   ├── auth.ts                     # scrypt password hashing, validation, HMAC Bearer middleware
│   ├── resumeParser.ts             # PDF text extraction (pdfjs-dist) & non-fabricated field parser
│   ├── nlpMatcher.ts               # TF-IDF Cosine Similarity, skill gap & 4-stage roadmap generator
│   ├── mlEngine.ts                 # Synthetic dataset, CART Decision Tree & Backprop ANN trainer
│   ├── pdfReport.ts                # Multi-section downloadable PDF report generator (pdfkit)
│   └── seedDemo.ts                 # Demo Candidate, Opt-In Candidates & Demo Recruiter seed
├── src/
│   ├── App.tsx                     # Role-based SaaS workspace shell & sidebar navigation
│   ├── api.ts                      # Bearer-authenticated fetch & PDF Blob downloader
│   ├── types.ts                    # Shared TypeScript interfaces
│   └── components/
│       ├── AuthView.tsx            # Login, registration & instant demo workspace selector
│       ├── Charts.tsx              # Chart.js bar & doughnut visualizations
│       ├── CandidateModules.tsx    # Dashboard, Upload Resume, Resume Analysis, Job Matching
│       ├── CareerModules.tsx       # Career Recommendations, Skill Gaps, Roadmaps, History, Profile
│       └── RecruiterWorkspace.tsx  # Recruiter Dashboard, Candidate Matcher, Jobs & Shortlist
├── django_reference/               # MCA Academic Python/Django + Keras + PyMuPDF source code
│   ├── requirements.txt
│   └── analyzer/
│       ├── models.py
│       └── ml_pipeline.py
└── data/                           # Auto-generated SQLite DB, uploads, synthetic dataset & weights
```

---

## Running the Live Application (Node.js + React + SQLite)

```bash
# 1. Install dependencies
npm install

# 2. Run full-stack development server (port 3000)
npm run dev

# 3. Type-check & build production bundle
npm run lint
npm run build
```

---

## Running the Python / Django Reference Locally in VS Code (MCA Viva)

```bash
cd django_reference
python3 -m venv venv
# Windows: venv\Scripts\activate
source venv/bin/activate
pip install -r requirements.txt

# 1. Create database tables & seed the 8 benchmark job roles
python manage.py makemigrations analyzer
python manage.py migrate
python seed_jobs.py

# 2. Train Decision Tree & TensorFlow/Keras ANN on synthetic dataset
python train_models.py

# 3. Start Django server on http://127.0.0.1:8000
python manage.py runserver 0.0.0.0:8000
```

VS Code users can also open the **Run and Debug** panel (`Ctrl + Shift + D`) and pick either **Run CareerAI (Live Node.js + React + SQLite)** or **Run CareerAI (Django Reference Server)** from `.vscode/launch.json`.

---

## Key Safeguards & Methodology Notes

- **Quality Score vs. Hiring Probability**: Resume Quality Score reflects structural completeness, verified skill depth, and project documentation—it does **not** claim to predict hiring probability.
- **No Fabricated Extraction**: Unavailable resume fields (name, email, phone, education, certifications, experience) are never guessed or invented; they are explicitly displayed as `"Not provided"`.
- **Synthetic ML Transparency**: Both the Decision Tree and ANN classifiers are trained on a clearly labeled 640-sample synthetic dataset (`80% train / 20% test`), with real held-out test Accuracy, Precision, Recall, and F1-Score displayed alongside an explicit limitations disclosure.
- **Recruiter Privacy Opt-In**: Recruiters can only view and shortlist candidate profiles when the candidate explicitly enables *"Share my latest resume profile with Recruiters"* in their profile settings.
