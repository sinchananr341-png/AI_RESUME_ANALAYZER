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
    return {
      id: `${stagePrefix}-${idx + 1}`,
      skill,
      task: `${defaultTask}: ${skill}`,
      resourceTitle: meta.resourceTitle,
      resourceType: meta.resourceType,
      estimatedHours: meta.hours,
    };
  };

  const softFocus = missingSoft.length > 0 ? missingSoft.slice(0, 2).join(' & ') : 'Technical Communication';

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
        },
        {
          id: 's4-2',
          skill: softFocus,
          task: `Practice structured technical storytelling & ${softFocus.toLowerCase()} interview scenarios`,
          resourceTitle: 'STAR Method & Technical System Walkthroughs',
          resourceType: 'Interview Prep',
          estimatedHours: 8,
        },
      ],
    },
  ];
}
