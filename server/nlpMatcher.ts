export interface JobRoleRecord {
  id: number;
  title: string;
  company: string;
  category: string;
  experience_level: string;
  description: string;
  required_technical_skills: string[];
  required_soft_skills: string[];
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

export interface LearningResourceLink {
  title: string;
  platform: string;
  url: string;
  kind: 'read' | 'video';
}

export interface RoadmapStage {
  stageNumber: number;
  title: string;
  focusSummary: string;
  milestones: Array<{
    id: string;
    skill: string;
    task: string;
    resourceTitle: string;
    resourceType: string;
    estimatedHours: number;
    readingLinks?: LearningResourceLink[];
    videoLinks?: LearningResourceLink[];
  }>;
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were', 'have', 'has',
  'had', 'not', 'but', 'you', 'your', 'our', 'can', 'will', 'all', 'any', 'into', 'using',
  'used', 'use', 'based', 'able', 'strong', 'good', 'experience', 'knowledge', 'skills',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

function buildTfIdfVectors(docs: string[]): Array<Map<string, number>> {
  const tokenizedDocs = docs.map(tokenize);
  const docFreq = new Map<string, number>();

  for (const tokens of tokenizedDocs) {
    const unique = new Set(tokens);
    for (const term of unique) {
      docFreq.set(term, (docFreq.get(term) ?? 0) + 1);
    }
  }

  const N = docs.length;
  return tokenizedDocs.map((tokens) => {
    const tf = new Map<string, number>();
    for (const term of tokens) {
      tf.set(term, (tf.get(term) ?? 0) + 1);
    }
    const vec = new Map<string, number>();
    const total = Math.max(1, tokens.length);
    for (const [term, count] of tf.entries()) {
      const idf = Math.log((1 + N) / (1 + (docFreq.get(term) ?? 0))) + 1;
      vec.set(term, (count / total) * idf);
    }
    return vec;
  });
}

function cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const [term, valA] of a.entries()) {
    normA += valA * valA;
    const valB = b.get(term);
    if (valB !== undefined) {
      dot += valA * valB;
    }
  }
  for (const valB of b.values()) {
    normB += valB * valB;
  }

  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function compareResumeWithJobs(
  resumeText: string,
  candidateTechSkills: string[],
  candidateSoftSkills: string[],
  jobs: JobRoleRecord[]
): JobMatchComparison[] {
  const jobDocs = jobs.map((j) =>
    [
      j.title,
      j.category,
      j.description,
      j.required_technical_skills.join(' '),
      j.required_soft_skills.join(' '),
    ].join(' ')
  );

  const resumeCompositeDoc = [
    resumeText,
    candidateTechSkills.join(' '),
    candidateSoftSkills.join(' '),
  ].join(' ');

  const vectors = buildTfIdfVectors([resumeCompositeDoc, ...jobDocs]);
  const resumeVec = vectors[0];

  const candidateAllLower = new Set(
    [...candidateTechSkills, ...candidateSoftSkills].map((s) => s.toLowerCase())
  );

  const results = jobs.map((job, idx) => {
    const jobVec = vectors[idx + 1];
    const cosineRaw = cosineSimilarity(resumeVec, jobVec);
    // Calibrated percentage scale for TF-IDF document similarity (0-100)
    const tfidfCosinePct = Math.min(100, Math.round(cosineRaw * 135 * 10) / 10);

    const matchedSkills: string[] = [];
    const missingTechnicalSkills: string[] = [];
    const missingSoftSkills: string[] = [];

    for (const reqTech of job.required_technical_skills) {
      const present =
        candidateAllLower.has(reqTech.toLowerCase()) ||
        resumeText.toLowerCase().includes(reqTech.toLowerCase());
      if (present) {
        matchedSkills.push(reqTech);
      } else {
        missingTechnicalSkills.push(reqTech);
      }
    }

    for (const reqSoft of job.required_soft_skills) {
      const present =
        candidateAllLower.has(reqSoft.toLowerCase()) ||
        resumeText.toLowerCase().includes(reqSoft.toLowerCase());
      if (present) {
        matchedSkills.push(reqSoft);
      } else {
        missingSoftSkills.push(reqSoft);
      }
    }

    const totalRequired = job.required_technical_skills.length + job.required_soft_skills.length;
    const coveragePct = totalRequired > 0 ? Math.round((matchedSkills.length / totalRequired) * 100) : 0;

    const techTotal = Math.max(1, job.required_technical_skills.length);
    const techMatched = job.required_technical_skills.length - missingTechnicalSkills.length;
    const skillMatchPct = Math.round((techMatched / techTotal) * 100);

    // Weighted blend of TF-IDF Cosine Similarity (45%) + Skill Requirement Coverage (55%)
    const compatibilityPct = Math.min(100, Math.round(tfidfCosinePct * 0.45 + coveragePct * 0.55));
    const prioritySkills = missingTechnicalSkills.slice(0, 4);

    return {
      jobId: job.id,
      jobTitle: job.title,
      company: job.company,
      category: job.category,
      tfidfCosinePct,
      skillMatchPct,
      compatibilityPct,
      matchedSkills,
      missingTechnicalSkills,
      missingSoftSkills,
      prioritySkills,
      coveragePct,
    };
  });

  return results.sort((a, b) => b.compatibilityPct - a.compatibilityPct);
}

const RESOURCE_CATALOG: Record<string, { resourceTitle: string; resourceType: string; hours: number }> = {
  Python: { resourceTitle: 'Official Python Tutorial & Data Structures', resourceType: 'Documentation & Labs', hours: 14 },
  OOP: { resourceTitle: 'Object-Oriented Design Patterns Practice', resourceType: 'Guided Exercises', hours: 10 },
  Django: { resourceTitle: 'Django Official Polling & Auth Architecture', resourceType: 'Framework Guide', hours: 16 },
  'Django REST Framework': { resourceTitle: 'DRF Serializers, ViewSets & JWT Auth', resourceType: 'API Workshop', hours: 12 },
  'REST API': { resourceTitle: 'RESTful API Design & OpenAPI Standards', resourceType: 'Architecture Spec', hours: 8 },
  SQL: { resourceTitle: 'Relational Modeling, Joins & Window Functions', resourceType: 'Interactive SQL', hours: 12 },
  PostgreSQL: { resourceTitle: 'PostgreSQL Indexing & Query Optimization', resourceType: 'Database Lab', hours: 10 },
  Git: { resourceTitle: 'Pro Git Branching, Rebasing & PR Workflows', resourceType: 'Version Control', hours: 6 },
  Docker: { resourceTitle: 'Containerizing Web Apps with Docker Compose', resourceType: 'DevOps Lab', hours: 10 },
  React: { resourceTitle: 'React Hooks, Component State & Routing', resourceType: 'Frontend Guide', hours: 16 },
  TypeScript: { resourceTitle: 'TypeScript Strict Types & Generics Handbook', resourceType: 'Language Track', hours: 10 },
  JavaScript: { resourceTitle: 'Modern ES6+ Async & DOM Fundamentals', resourceType: 'Core Track', hours: 14 },
  HTML5: { resourceTitle: 'Semantic HTML5 & Accessible Landmarks', resourceType: 'Web Standards', hours: 6 },
  CSS3: { resourceTitle: 'CSS Grid, Flexbox & Responsive Layouts', resourceType: 'Layout Studio', hours: 8 },
  'Tailwind CSS': { resourceTitle: 'Utility-First Design Systems with Tailwind', resourceType: 'UI Practice', hours: 6 },
  'Machine Learning': { resourceTitle: 'Supervised Learning & Validation Foundations', resourceType: 'ML Curriculum', hours: 18 },
  'Scikit-learn': { resourceTitle: 'Scikit-learn Pipelines, TF-IDF & Evaluation', resourceType: 'ML Lab', hours: 12 },
  TensorFlow: { resourceTitle: 'Keras Sequential & Dense Neural Networks', resourceType: 'Deep Learning Lab', hours: 16 },
  Keras: { resourceTitle: 'Model Training, Regularization & Serialization', resourceType: 'Deep Learning Lab', hours: 12 },
  NLP: { resourceTitle: 'Tokenization, Stemming, TF-IDF & Text Features', resourceType: 'NLP Module', hours: 12 },
  Pandas: { resourceTitle: 'Data Cleaning & Aggregation with Pandas', resourceType: 'Data Lab', hours: 10 },
  NumPy: { resourceTitle: 'Vectorized Array Operations in NumPy', resourceType: 'Math Computing', hours: 8 },
  'Power BI': { resourceTitle: 'Interactive Executive Dashboards & DAX', resourceType: 'BI Workshop', hours: 12 },
  Tableau: { resourceTitle: 'Visual Analytics & Calculated Fields', resourceType: 'BI Workshop', hours: 12 },
  Selenium: { resourceTitle: 'Automated Browser Testing with Page Objects', resourceType: 'QA Automation', hours: 12 },
  Postman: { resourceTitle: 'API Collections, Assertions & Newman CLI', resourceType: 'API Testing', hours: 6 },
  Jira: { resourceTitle: 'Defect Lifecycle & Agile Sprint Tracking', resourceType: 'QA Workflow', hours: 4 },
  Java: { resourceTitle: 'Core Java Collections, Streams & Concurrency', resourceType: 'Core Track', hours: 16 },
  'Spring Boot': { resourceTitle: 'Spring Boot REST Controllers & JPA Data', resourceType: 'Framework Lab', hours: 18 },
  Figma: { resourceTitle: 'Auto-Layout Components & Interactive Flows', resourceType: 'Design Tooling', hours: 12 },
  'User Research': { resourceTitle: 'Structured Interviews & Affinity Mapping', resourceType: 'UX Research', hours: 8 },
  Accessibility: { resourceTitle: 'WCAG AA Contrast & Keyboard Navigation Audit', resourceType: 'A11y Checklist', hours: 6 },
};

const CURATED_READ_DOCS: Record<string, Array<{ title: string; platform: string; url: string }>> = {
  Python: [
    { title: 'Official Python 3 Tutorial', platform: 'Python Docs', url: 'https://docs.python.org/3/tutorial/' },
    { title: 'Real Python Guides & Tutorials', platform: 'Real Python', url: 'https://realpython.com/search?q=python+fundamentals' },
  ],
  OOP: [
    { title: 'Object-Oriented Programming in Python', platform: 'Real Python', url: 'https://realpython.com/python3-object-oriented-programming/' },
    { title: 'OOP Concepts & Design Patterns', platform: 'Refactoring Guru', url: 'https://refactoring.guru/design-patterns' },
  ],
  Django: [
    { title: 'Official Django Documentation & Polls Tutorial', platform: 'Django Docs', url: 'https://docs.djangoproject.com/en/stable/intro/tutorial01/' },
    { title: 'Django Girls Open Study Guide', platform: 'Django Girls', url: 'https://tutorial.djangogirls.org/en/' },
  ],
  'Django REST Framework': [
    { title: 'DRF Quickstart & Serializers Guide', platform: 'DRF Official Docs', url: 'https://www.django-rest-framework.org/tutorial/quickstart/' },
    { title: 'Building REST APIs with Django', platform: 'Real Python', url: 'https://realpython.com/search?q=django+rest+framework' },
  ],
  'REST API': [
    { title: 'RESTful Web API Design Best Practices', platform: 'Microsoft Learn', url: 'https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design' },
    { title: 'HTTP Methods & Status Codes Reference', platform: 'MDN Web Docs', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Methods' },
  ],
  SQL: [
    { title: 'Interactive SQL Lessons & Joins', platform: 'SQLBolt', url: 'https://sqlbolt.com/' },
    { title: 'SQL Reference & Query Examples', platform: 'W3Schools', url: 'https://www.w3schools.com/sql/' },
  ],
  PostgreSQL: [
    { title: 'PostgreSQL Official Tutorial', platform: 'PostgreSQL Docs', url: 'https://www.postgresql.org/docs/current/tutorial.html' },
    { title: 'PostgreSQL Practical Exercises', platform: 'PostgreSQL Tutorial', url: 'https://www.postgresqltutorial.com/' },
  ],
  MySQL: [
    { title: 'MySQL Official Getting Started Guide', platform: 'MySQL Docs', url: 'https://dev.mysql.com/doc/mysql-getting-started/en/' },
    { title: 'MySQL Queries & Schema Tutorial', platform: 'W3Schools', url: 'https://www.w3schools.com/mysql/' },
  ],
  Git: [
    { title: 'Pro Git Book (Free Complete Edition)', platform: 'Git Official', url: 'https://git-scm.com/book/en/v2' },
    { title: 'Learn Git Branching Interactive Sandbox', platform: 'GitHub Docs', url: 'https://docs.github.com/en/get-started/using-git/about-git' },
  ],
  Docker: [
    { title: 'Docker Official Get Started Guide', platform: 'Docker Docs', url: 'https://docs.docker.com/get-started/' },
    { title: 'Docker Compose Multi-Container Apps', platform: 'Docker Docs', url: 'https://docs.docker.com/compose/gettingstarted/' },
  ],
  React: [
    { title: 'Learn React — Describing UI & Managing State', platform: 'React Official Docs', url: 'https://react.dev/learn' },
    { title: 'React TypeScript Cheatsheet', platform: 'React + TS Guide', url: 'https://react-typescript-cheatsheet.netlify.app/' },
  ],
  TypeScript: [
    { title: 'TypeScript Handbook & Everyday Types', platform: 'TypeScript Docs', url: 'https://www.typescriptlang.org/docs/handbook/intro.html' },
    { title: 'TypeScript for JS Programmers', platform: 'TypeScript Docs', url: 'https://www.typescriptlang.org/docs/handbook/typescript-in-5-minutes.html' },
  ],
  JavaScript: [
    { title: 'JavaScript Guide & Async/Await', platform: 'MDN Web Docs', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide' },
    { title: 'The Modern JavaScript Tutorial', platform: 'JavaScript.info', url: 'https://javascript.info/' },
  ],
  HTML5: [
    { title: 'HTML Elements & Semantic Structure', platform: 'MDN Web Docs', url: 'https://developer.mozilla.org/en-US/docs/Web/HTML' },
    { title: 'Web.dev Learn HTML Course', platform: 'web.dev', url: 'https://web.dev/learn/html' },
  ],
  CSS3: [
    { title: 'CSS Layout, Flexbox & Grid Guide', platform: 'MDN Web Docs', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS' },
    { title: 'Web.dev Learn CSS Modules', platform: 'web.dev', url: 'https://web.dev/learn/css' },
  ],
  'Tailwind CSS': [
    { title: 'Tailwind CSS Official Documentation', platform: 'Tailwind Docs', url: 'https://tailwindcss.com/docs/styling-with-utility-classes' },
    { title: 'Responsive Design Utilities Guide', platform: 'Tailwind Docs', url: 'https://tailwindcss.com/docs/responsive-design' },
  ],
  'Node.js': [
    { title: 'Node.js Official Introduction & Guides', platform: 'Node.js Docs', url: 'https://nodejs.org/en/learn/getting-started/introduction-to-nodejs' },
    { title: 'Express.js Routing & Middleware Guide', platform: 'Express Docs', url: 'https://expressjs.com/en/guide/routing.html' },
  ],
  Flask: [
    { title: 'Flask Official Quickstart & Blueprints', platform: 'Flask Docs', url: 'https://flask.palletsprojects.com/en/stable/quickstart/' },
    { title: 'Flask Web App Mega-Guide', platform: 'Real Python', url: 'https://realpython.com/tutorials/flask/' },
  ],
  FastAPI: [
    { title: 'FastAPI Official Tutorial & User Guide', platform: 'FastAPI Docs', url: 'https://fastapi.tiangolo.com/tutorial/' },
    { title: 'Async Python APIs with FastAPI', platform: 'Real Python', url: 'https://realpython.com/fastapi-python-web-apis/' },
  ],
  'Machine Learning': [
    { title: 'Intro to Machine Learning Interactive Guide', platform: 'Kaggle Learn', url: 'https://www.kaggle.com/learn/intro-to-machine-learning' },
    { title: 'Google Machine Learning Crash Course', platform: 'Google Developers', url: 'https://developers.google.com/machine-learning/crash-course' },
  ],
  'Scikit-learn': [
    { title: 'Scikit-learn User Guide & Pipelines', platform: 'Scikit-learn Docs', url: 'https://scikit-learn.org/stable/user_guide.html' },
    { title: 'Working With Text Data (TF-IDF)', platform: 'Scikit-learn Docs', url: 'https://scikit-learn.org/stable/tutorial/text_analytics/working_with_text_data.html' },
  ],
  TensorFlow: [
    { title: 'TensorFlow 2 Official Beginner Tutorials', platform: 'TensorFlow Docs', url: 'https://www.tensorflow.org/tutorials' },
    { title: 'Intro to Deep Learning Exercises', platform: 'Kaggle Learn', url: 'https://www.kaggle.com/learn/intro-to-deep-learning' },
  ],
  Keras: [
    { title: 'Keras Developer Guides & Sequential API', platform: 'Keras Docs', url: 'https://keras.io/guides/' },
    { title: 'Training & Evaluation with Keras', platform: 'TensorFlow Docs', url: 'https://www.tensorflow.org/guide/keras/training_with_built_in_methods' },
  ],
  NLP: [
    { title: 'Natural Language Processing Curriculum', platform: 'Hugging Face Learn', url: 'https://huggingface.co/learn/nlp-course' },
    { title: 'NLTK Book & Text Processing Basics', platform: 'NLTK Docs', url: 'https://www.nltk.org/book/' },
  ],
  Pandas: [
    { title: '10 Minutes to Pandas & User Guide', platform: 'Pandas Docs', url: 'https://pandas.pydata.org/docs/user_guide/10min.html' },
    { title: 'Hands-On Pandas Micro-Course', platform: 'Kaggle Learn', url: 'https://www.kaggle.com/learn/pandas' },
  ],
  NumPy: [
    { title: 'NumPy Quickstart & Array Broadcasting', platform: 'NumPy Docs', url: 'https://numpy.org/doc/stable/user/quickstart.html' },
    { title: 'NumPy Illustrated Visual Guide', platform: 'Real Python', url: 'https://realpython.com/numpy-tutorial/' },
  ],
  'Power BI': [
    { title: 'Get Started Building with Power BI', platform: 'Microsoft Learn', url: 'https://learn.microsoft.com/en-us/training/powerplatform/power-bi' },
    { title: 'DAX Fundamentals & Data Modeling', platform: 'Microsoft Learn', url: 'https://learn.microsoft.com/en-us/dax/' },
  ],
  Tableau: [
    { title: 'Tableau Official Free Training Videos & Docs', platform: 'Tableau Learn', url: 'https://www.tableau.com/learn/training' },
    { title: 'Visual Analytics Best Practices', platform: 'Tableau Help', url: 'https://help.tableau.com/current/pro/desktop/en-us/gettingstarted_overview.htm' },
  ],
  Selenium: [
    { title: 'Selenium WebDriver Official Docs', platform: 'Selenium Docs', url: 'https://www.selenium.dev/documentation/webdriver/' },
    { title: 'Page Object Model & Test Patterns', platform: 'Selenium Docs', url: 'https://www.selenium.dev/documentation/test_practices/encouraged/page_object_models/' },
  ],
  Postman: [
    { title: 'Postman Learning Center & API Tests', platform: 'Postman Docs', url: 'https://learning.postman.com/docs/getting-started/overview/' },
    { title: 'Writing Automated Test Scripts in Postman', platform: 'Postman Docs', url: 'https://learning.postman.com/docs/writing-scripts/test-scripts/' },
  ],
  Jira: [
    { title: 'Jira Software Agile Guides', platform: 'Atlassian Docs', url: 'https://www.atlassian.com/software/jira/guides' },
    { title: 'Scrum & Kanban Bug Tracking Workflow', platform: 'Atlassian Agile', url: 'https://www.atlassian.com/agile' },
  ],
  Java: [
    { title: 'Official Java Language Tutorials', platform: 'Oracle Java Docs', url: 'https://dev.java/learn/' },
    { title: 'Java Collections & Streams Guide', platform: 'Baeldung', url: 'https://www.baeldung.com/java-8-streams' },
  ],
  'Spring Boot': [
    { title: 'Spring Boot Building a RESTful Web Service', platform: 'Spring Guides', url: 'https://spring.io/guides/gs/rest-service' },
    { title: 'Spring Data JPA Official Guide', platform: 'Spring Guides', url: 'https://spring.io/guides/gs/accessing-data-jpa' },
  ],
  Figma: [
    { title: 'Figma Learn Design Fundamentals', platform: 'Figma Help', url: 'https://help.figma.com/hc/en-us/categories/360002051613' },
    { title: 'Auto Layout & Components Guide', platform: 'Figma Help', url: 'https://help.figma.com/hc/en-us/articles/360040451373' },
  ],
  'User Research': [
    { title: 'UX Research Methods Field Guide', platform: 'Nielsen Norman Group', url: 'https://www.nngroup.com/articles/which-ux-research-methods/' },
    { title: 'Usability Testing 101 Guide', platform: 'Nielsen Norman Group', url: 'https://www.nngroup.com/articles/usability-testing-101/' },
  ],
  Accessibility: [
    { title: 'Web Accessibility Fundamentals (WCAG)', platform: 'W3C WAI', url: 'https://www.w3.org/WAI/fundamentals/accessibility-intro/' },
    { title: 'Web.dev Learn Accessibility', platform: 'web.dev', url: 'https://web.dev/learn/accessibility' },
  ],
};

export function getSkillLearningLinks(skill: string): {
  readingLinks: LearningResourceLink[];
  videoLinks: LearningResourceLink[];
} {
  const cleanSkill = skill.replace(/\s+Deep Dive$/i, '').replace(/\s+Core Fundamentals$/i, '').trim();
  const curated = CURATED_READ_DOCS[cleanSkill] ?? CURATED_READ_DOCS[skill];

  const isDataOrMl = /machine learning|scikit|tensorflow|keras|nlp|pandas|numpy|data|statistics/i.test(cleanSkill);
  const isCapstone = /capstone/i.test(cleanSkill);
  const isSoftOrInterview = /communication|teamwork|leadership|storytelling|problem solving|critical thinking|analytical/i.test(cleanSkill);

  let readingLinks: LearningResourceLink[];
  if (curated) {
    readingLinks = curated.map((c) => ({ ...c, kind: 'read' as const }));
  } else if (isCapstone) {
    readingLinks = [
      {
        title: 'Writing Effective Project READMEs & Docs',
        platform: 'GitHub Docs',
        url: 'https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes',
        kind: 'read',
      },
      {
        title: 'Role-Based Developer Roadmaps & Checklists',
        platform: 'roadmap.sh',
        url: 'https://roadmap.sh/',
        kind: 'read',
      },
    ];
  } else if (isSoftOrInterview) {
    readingLinks = [
      {
        title: 'STAR Method & Behavioral Interview Guide',
        platform: 'Tech Interview Handbook',
        url: 'https://www.techinterviewhandbook.org/behavioral-interview/',
        kind: 'read',
      },
      {
        title: 'Engineering Communication & Code Reviews',
        platform: 'Google Eng Practices',
        url: 'https://google.github.io/eng-practices/review/',
        kind: 'read',
      },
    ];
  } else {
    readingLinks = [
      {
        title: `${cleanSkill} Reference & Tutorials`,
        platform: 'GeeksforGeeks',
        url: `https://www.geeksforgeeks.org/search/?gq=${encodeURIComponent(cleanSkill)}`,
        kind: 'read',
      },
      {
        title: `${cleanSkill} Practical Articles`,
        platform: 'freeCodeCamp News',
        url: `https://www.freecodecamp.org/news/search/?query=${encodeURIComponent(cleanSkill)}`,
        kind: 'read',
      },
    ];
  }

  const videoLinks: LearningResourceLink[] = [
    {
      title: `${cleanSkill} Video Tutorials & Crash Courses`,
      platform: 'YouTube',
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${cleanSkill} full tutorial course`)}`,
      kind: 'video',
    },
    {
      title: isDataOrMl
        ? `${cleanSkill} Interactive Notebooks & Lessons`
        : `${cleanSkill} Guided Coding Curriculum`,
      platform: isDataOrMl ? 'Kaggle Learn' : 'freeCodeCamp',
      url: isDataOrMl
        ? 'https://www.kaggle.com/learn'
        : `https://www.freecodecamp.org/news/search/?query=${encodeURIComponent(cleanSkill)}`,
      kind: 'video',
    },
    {
      title: `${cleanSkill} Structured Video Courses`,
      platform: 'Coursera',
      url: `https://www.coursera.org/search?query=${encodeURIComponent(cleanSkill)}`,
      kind: 'video',
    },
    {
      title: `${cleanSkill} University & Professional Lectures`,
      platform: 'edX',
      url: `https://www.edx.org/search?q=${encodeURIComponent(cleanSkill)}`,
      kind: 'video',
    },
  ];

  return { readingLinks, videoLinks };
}

export function enrichRoadmapStages(stages: RoadmapStage[]): RoadmapStage[] {
  return stages.map((stage) => ({
    ...stage,
    milestones: stage.milestones.map((ms) => {
      if (ms.readingLinks && ms.readingLinks.length > 0 && ms.videoLinks && ms.videoLinks.length > 0) {
        return ms;
      }
      const links = getSkillLearningLinks(ms.skill);
      return {
        ...ms,
        readingLinks: ms.readingLinks && ms.readingLinks.length > 0 ? ms.readingLinks : links.readingLinks,
        videoLinks: ms.videoLinks && ms.videoLinks.length > 0 ? ms.videoLinks : links.videoLinks,
      };
    }),
  }));
}

export function generateLearningRoadmap(
  targetRole: string,
  missingTechnical: string[],
  missingSoft: string[],
  existingSkills: string[]
): RoadmapStage[] {
  const uniqueMissing = Array.from(new Set(missingTechnical));
  const stage1Skills: string[] = [];
  const stage2Skills: string[] = [];
  const stage3Skills: string[] = [];

  const coreFoundationSet = new Set(['Python', 'JavaScript', 'TypeScript', 'Java', 'HTML5', 'CSS3', 'OOP', 'Statistics', 'Manual Testing', 'Wireframing', 'User Research']);
  const frameworkSet = new Set(['Django', 'Django REST Framework', 'React', 'Node.js', 'Flask', 'FastAPI', 'Spring Boot', 'Hibernate', 'Scikit-learn', 'TensorFlow', 'Keras', 'NLP', 'Selenium', 'Figma', 'Prototyping', 'Design Systems', 'Power BI', 'Tableau', 'Tailwind CSS']);

  for (const skill of uniqueMissing) {
    if (coreFoundationSet.has(skill)) {
      stage1Skills.push(skill);
    } else if (frameworkSet.has(skill)) {
      stage2Skills.push(skill);
    } else {
      stage3Skills.push(skill);
    }
  }

  // Ensure balanced stages even if the candidate already covers some foundations
  if (stage1Skills.length === 0) {
    stage1Skills.push(existingSkills[0] ? `${existingSkills[0]} Deep Dive` : `${targetRole} Core Fundamentals`);
  }
  if (stage2Skills.length === 0) {
    stage2Skills.push('REST API Architecture', 'Modular Application Design');
  }
  if (stage3Skills.length === 0) {
    stage3Skills.push('SQL', 'Git');
  }

  const mapMilestone = (stagePrefix: string, skill: string, idx: number, defaultTask: string) => {
    const meta = RESOURCE_CATALOG[skill] ?? {
      resourceTitle: `${skill} Applied Practice & Reference Guide`,
      resourceType: 'Structured Module',
      hours: 8,
    };
    const links = getSkillLearningLinks(skill);
    return {
      id: `${stagePrefix}-${idx + 1}`,
      skill,
      task: `${defaultTask}: ${skill}`,
      resourceTitle: meta.resourceTitle,
      resourceType: meta.resourceType,
      estimatedHours: meta.hours,
      readingLinks: links.readingLinks,
      videoLinks: links.videoLinks,
    };
  };

  const softFocus = missingSoft.length > 0 ? missingSoft.slice(0, 2).join(' & ') : 'Technical Communication';
  const capstoneLinks = getSkillLearningLinks(`${targetRole} Capstone`);
  const softLinks = getSkillLearningLinks(softFocus);

  return [
    {
      stageNumber: 1,
      title: 'Core Foundations',
      focusSummary: `Solidify language syntax, core problem solving, and foundational ${targetRole} concepts.`,
      milestones: stage1Skills.slice(0, 4).map((s, i) => mapMilestone('s1', s, i, 'Master core concepts in')),
    },
    {
      stageNumber: 2,
      title: 'Frameworks, Libraries & Patterns',
      focusSummary: `Build production-aligned modules using primary frameworks required for ${targetRole}.`,
      milestones: stage2Skills.slice(0, 4).map((s, i) => mapMilestone('s2', s, i, 'Implement hands-on module with')),
    },
    {
      stageNumber: 3,
      title: 'Data Persistence, Tooling & Quality',
      focusSummary: 'Strengthen database querying, version control, testing, and deployment workflows.',
      milestones: stage3Skills.slice(0, 4).map((s, i) => mapMilestone('s3', s, i, 'Configure and verify')),
    },
    {
      stageNumber: 4,
      title: 'Capstone Portfolio & Interview Readiness',
      focusSummary: `Synthesize missing skills into measurable portfolio artifacts and refine ${softFocus}.`,
      milestones: [
        {
          id: 's4-1',
          skill: `${targetRole} Capstone`,
          task: `Build and deploy 1 end-to-end ${targetRole} portfolio project with README & tests`,
          resourceTitle: 'End-to-End Architecture & Documentation Checklist',
          resourceType: 'Capstone Project',
          estimatedHours: 16,
          readingLinks: capstoneLinks.readingLinks,
          videoLinks: capstoneLinks.videoLinks,
        },
        {
          id: 's4-2',
          skill: softFocus,
          task: `Practice structured technical storytelling & ${softFocus.toLowerCase()} interview scenarios`,
          resourceTitle: 'STAR Method & Technical System Walkthroughs',
          resourceType: 'Interview Prep',
          estimatedHours: 8,
          readingLinks: softLinks.readingLinks,
          videoLinks: softLinks.videoLinks,
        },
      ],
    },
  ];
}
