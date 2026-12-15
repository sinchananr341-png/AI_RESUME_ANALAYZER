import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

export interface ParsedSkill {
  name: string;
  type: 'technical' | 'soft';
  confidence: number;
}

export interface ParsedResume {
  extractedText: string;
  wordCount: number;
  candidateName: string | null;
  email: string | null;
  phone: string | null;
  education: string[];
  technicalSkills: string[];
  softSkills: string[];
  skillsWithConfidence: ParsedSkill[];
  projects: string[];
  certifications: string[];
  experience: string[];
}

export interface ResumeAnalysisResult {
  qualityScore: number;
  completenessScore: number;
  technicalScore: number;
  softSkillScore: number;
  projectScore: number;
  experienceScore: number;
  educationScore: number;
  certificationsScore: number;
  strengths: string[];
  missingInfo: string[];
  suggestions: string[];
  keywords: Array<{ term: string; count: number }>;
}

interface SkillDefinition {
  canonical: string;
  aliases: string[];
  type: 'technical' | 'soft';
}

export const SKILL_TAXONOMY: SkillDefinition[] = [
  // Programming & Core Languages
  { canonical: 'Python', aliases: ['python', 'python3', 'py'], type: 'technical' },
  { canonical: 'JavaScript', aliases: ['javascript', 'js', 'es6', 'ecmascript'], type: 'technical' },
  { canonical: 'TypeScript', aliases: ['typescript', 'ts'], type: 'technical' },
  { canonical: 'Java', aliases: ['java', 'core java', 'j2ee'], type: 'technical' },
  { canonical: 'C++', aliases: ['c++', 'cpp'], type: 'technical' },
  { canonical: 'C', aliases: ['c programming', 'ansi c'], type: 'technical' },
  { canonical: 'C#', aliases: ['c#', 'csharp', '.net'], type: 'technical' },
  { canonical: 'SQL', aliases: ['sql', 'structured query language', 't-sql', 'pl/sql'], type: 'technical' },
  { canonical: 'PHP', aliases: ['php'], type: 'technical' },
  { canonical: 'Go', aliases: ['golang', 'go language'], type: 'technical' },

  // Web & Frameworks
  { canonical: 'HTML5', aliases: ['html', 'html5'], type: 'technical' },
  { canonical: 'CSS3', aliases: ['css', 'css3', 'scss', 'sass'], type: 'technical' },
  { canonical: 'React', aliases: ['react', 'reactjs', 'react.js'], type: 'technical' },
  { canonical: 'Angular', aliases: ['angular', 'angularjs'], type: 'technical' },
  { canonical: 'Vue.js', aliases: ['vue', 'vuejs', 'vue.js'], type: 'technical' },
  { canonical: 'Node.js', aliases: ['node', 'nodejs', 'node.js'], type: 'technical' },
  { canonical: 'Express.js', aliases: ['express', 'expressjs', 'express.js'], type: 'technical' },
  { canonical: 'Next.js', aliases: ['nextjs', 'next.js'], type: 'technical' },
  { canonical: 'Django', aliases: ['django'], type: 'technical' },
  { canonical: 'Django REST Framework', aliases: ['django rest framework', 'drf', 'django rest'], type: 'technical' },
  { canonical: 'Flask', aliases: ['flask'], type: 'technical' },
  { canonical: 'FastAPI', aliases: ['fastapi'], type: 'technical' },
  { canonical: 'Spring Boot', aliases: ['spring boot', 'spring', 'spring mvc'], type: 'technical' },
  { canonical: 'Hibernate', aliases: ['hibernate', 'jpa'], type: 'technical' },
  { canonical: 'Bootstrap', aliases: ['bootstrap', 'bootstrap 5'], type: 'technical' },
  { canonical: 'Tailwind CSS', aliases: ['tailwind', 'tailwindcss', 'tailwind css'], type: 'technical' },
  { canonical: 'REST API', aliases: ['rest api', 'restful', 'rest apis', 'restful apis', 'web api'], type: 'technical' },
  { canonical: 'GraphQL', aliases: ['graphql'], type: 'technical' },
  { canonical: 'OOP', aliases: ['oop', 'object oriented programming', 'object-oriented programming'], type: 'technical' },

  // Databases
  { canonical: 'PostgreSQL', aliases: ['postgresql', 'postgres'], type: 'technical' },
  { canonical: 'MySQL', aliases: ['mysql'], type: 'technical' },
  { canonical: 'SQLite', aliases: ['sqlite', 'sqlite3'], type: 'technical' },
  { canonical: 'MongoDB', aliases: ['mongodb', 'mongo'], type: 'technical' },
  { canonical: 'Redis', aliases: ['redis'], type: 'technical' },

  // AI / ML / Data Science
  { canonical: 'Machine Learning', aliases: ['machine learning', 'ml'], type: 'technical' },
  { canonical: 'Deep Learning', aliases: ['deep learning', 'neural networks', 'ann', 'cnn', 'rnn'], type: 'technical' },
  { canonical: 'Scikit-learn', aliases: ['scikit-learn', 'sklearn', 'scikit learn'], type: 'technical' },
  { canonical: 'TensorFlow', aliases: ['tensorflow', 'tf'], type: 'technical' },
  { canonical: 'Keras', aliases: ['keras'], type: 'technical' },
  { canonical: 'PyTorch', aliases: ['pytorch'], type: 'technical' },
  { canonical: 'NLP', aliases: ['nlp', 'natural language processing', 'spacy', 'nltk', 'tf-idf'], type: 'technical' },
  { canonical: 'Pandas', aliases: ['pandas'], type: 'technical' },
  { canonical: 'NumPy', aliases: ['numpy'], type: 'technical' },
  { canonical: 'Matplotlib', aliases: ['matplotlib', 'seaborn'], type: 'technical' },
  { canonical: 'Power BI', aliases: ['power bi', 'powerbi'], type: 'technical' },
  { canonical: 'Tableau', aliases: ['tableau'], type: 'technical' },
  { canonical: 'Excel', aliases: ['excel', 'ms excel', 'microsoft excel'], type: 'technical' },
  { canonical: 'Statistics', aliases: ['statistics', 'statistical analysis', 'hypothesis testing'], type: 'technical' },
  { canonical: 'Data Visualization', aliases: ['data visualization', 'chart.js', 'plotly', 'd3.js'], type: 'technical' },

  // Testing & QA
  { canonical: 'Manual Testing', aliases: ['manual testing', 'test cases', 'black box testing', 'uat'], type: 'technical' },
  { canonical: 'Selenium', aliases: ['selenium', 'selenium webdriver'], type: 'technical' },
  { canonical: 'Pytest', aliases: ['pytest', 'unittest'], type: 'technical' },
  { canonical: 'JUnit', aliases: ['junit', 'mockito'], type: 'technical' },
  { canonical: 'API Testing', aliases: ['api testing', 'integration testing', 'qa automation'], type: 'technical' },
  { canonical: 'Postman', aliases: ['postman'], type: 'technical' },
  { canonical: 'Jira', aliases: ['jira', 'bugzilla'], type: 'technical' },
  { canonical: 'Playwright', aliases: ['playwright', 'cypress'], type: 'technical' },

  // DevOps, Tools & Design
  { canonical: 'Git', aliases: ['git', 'github', 'gitlab', 'version control'], type: 'technical' },
  { canonical: 'Docker', aliases: ['docker', 'containerization'], type: 'technical' },
  { canonical: 'Kubernetes', aliases: ['kubernetes', 'k8s'], type: 'technical' },
  { canonical: 'AWS', aliases: ['aws', 'amazon web services', 'ec2', 's3'], type: 'technical' },
  { canonical: 'Linux', aliases: ['linux', 'ubuntu', 'bash', 'shell scripting'], type: 'technical' },
  { canonical: 'Maven', aliases: ['maven', 'gradle'], type: 'technical' },
  { canonical: 'Figma', aliases: ['figma'], type: 'technical' },
  { canonical: 'Wireframing', aliases: ['wireframing', 'wireframes'], type: 'technical' },
  { canonical: 'Prototyping', aliases: ['prototyping', 'interactive prototypes', 'adobe xd'], type: 'technical' },
  { canonical: 'User Research', aliases: ['user research', 'ux research', 'personas', 'user interviews'], type: 'technical' },
  { canonical: 'Design Systems', aliases: ['design systems', 'ui kit', 'component library'], type: 'technical' },
  { canonical: 'Accessibility', aliases: ['accessibility', 'wcag', 'a11y'], type: 'technical' },
  { canonical: 'Typography', aliases: ['typography', 'visual hierarchy'], type: 'technical' },
  { canonical: 'Usability Testing', aliases: ['usability testing', 'heuristic evaluation'], type: 'technical' },

  // Soft Skills
  { canonical: 'Communication', aliases: ['communication', 'verbal communication', 'written communication', 'presentation'], type: 'soft' },
  { canonical: 'Problem Solving', aliases: ['problem solving', 'problem-solving', 'troubleshooting'], type: 'soft' },
  { canonical: 'Teamwork', aliases: ['teamwork', 'team player', 'team collaboration'], type: 'soft' },
  { canonical: 'Leadership', aliases: ['leadership', 'team lead', 'mentoring'], type: 'soft' },
  { canonical: 'Analytical Thinking', aliases: ['analytical thinking', 'analytical skills', 'critical analysis'], type: 'soft' },
  { canonical: 'Critical Thinking', aliases: ['critical thinking'], type: 'soft' },
  { canonical: 'Time Management', aliases: ['time management', 'prioritization', 'deadlines'], type: 'soft' },
  { canonical: 'Adaptability', aliases: ['adaptability', 'quick learner', 'fast learner', 'flexible'], type: 'soft' },
  { canonical: 'Attention to Detail', aliases: ['attention to detail', 'detail-oriented', 'detail oriented'], type: 'soft' },
  { canonical: 'Collaboration', aliases: ['collaboration', 'cross-functional', 'collaborative'], type: 'soft' },
  { canonical: 'Creativity', aliases: ['creativity', 'creative thinking', 'design thinking'], type: 'soft' },
  { canonical: 'Empathy', aliases: ['empathy', 'user empathy'], type: 'soft' },
  { canonical: 'Ownership', aliases: ['ownership', 'self-motivated', 'initiative', 'accountability'], type: 'soft' },
  { canonical: 'Documentation', aliases: ['documentation', 'technical writing'], type: 'soft' },
  { canonical: 'Research', aliases: ['research', 'literature review'], type: 'soft' },
  { canonical: 'Storytelling', aliases: ['storytelling', 'data storytelling'], type: 'soft' },
  { canonical: 'Patience', aliases: ['patience', 'persistence'], type: 'soft' },
];

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were', 'have', 'has',
  'had', 'not', 'but', 'you', 'your', 'our', 'can', 'will', 'all', 'any', 'into', 'using',
  'used', 'use', 'based', 'work', 'worked', 'working', 'experience', 'resume', 'curriculum',
  'vitae', 'page', 'email', 'phone', 'address', 'profile', 'summary', 'objective', 'skills',
  'projects', 'education', 'certifications', 'university', 'college', 'school', 'india',
  'present', 'jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec',
  'built', 'developed', 'created', 'designed', 'implemented', 'managed', 'team', 'good',
]);

export async function extractTextFromPdfBuffer(buffer: Buffer): Promise<string> {
  if (buffer.length < 5 || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new Error('Invalid PDF signature. Please upload a valid PDF document.');
  }

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    verbosity: 0,
  });

  const pdfDoc = await loadingTask.promise;
  const pageTexts: string[] = [];

  for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
    const page = await pdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();
    let lastY: number | null = null;
    let currentLine = '';
    const lines: string[] = [];

    for (const item of textContent.items) {
      if (!('str' in item)) continue;
      const str = item.str;
      const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;

      if (lastY !== null && y !== null && Math.abs(y - lastY) > 3) {
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = str;
      } else {
        currentLine = currentLine ? `${currentLine} ${str}` : str;
      }
      lastY = y;
    }
    if (currentLine.trim()) lines.push(currentLine.trim());
    pageTexts.push(lines.join('\n'));
  }

  const combined = pageTexts
    .join('\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!combined || combined.length < 25) {
    throw new Error('No readable text could be extracted from this PDF. Scanned image-only PDFs without embedded text are not supported.');
  }

  return combined;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractSectionLines(lines: string[], headerPatterns: RegExp[], stopPatterns: RegExp[]): string[] {
  const collected: string[] = [];
  let capturing = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const isTargetHeader = headerPatterns.some((re) => re.test(line)) && line.length < 48;
    if (isTargetHeader) {
      capturing = true;
      continue;
    }

    const isOtherHeader = stopPatterns.some((re) => re.test(line)) && line.length < 48;
    if (capturing && isOtherHeader) {
      break;
    }

    if (capturing) {
      collected.push(line);
    }
  }
  return collected;
}

export function parseResumeText(text: string): ParsedResume {
  const normalizedText = text.trim();
  const lines = normalizedText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const words = normalizedText.split(/\s+/).filter(Boolean);

  // Email & Phone (never fabricated)
  const emailMatch = normalizedText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = normalizedText.match(/(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3,5}\)?[-.\s]?)?\d{3,5}[-.\s]?\d{4,5}/);
  const validPhone = phoneMatch && phoneMatch[0].replace(/\D/g, '').length >= 10 ? phoneMatch[0].trim() : null;

  // Candidate name heuristic from first 5 non-empty lines
  const nonNameKeywords = /^(resume|curriculum|vitae|profile|summary|contact|email|phone|mobile|address|github|linkedin|objective|education|skills|experience|projects)$/i;
  let candidateName: string | null = null;
  for (const line of lines.slice(0, 5)) {
    const cleaned = line.replace(/[|•·]/g, ' ').trim();
    if (
      cleaned.length >= 3 &&
      cleaned.length <= 45 &&
      !cleaned.includes('@') &&
      !/\d{4}/.test(cleaned) &&
      !nonNameKeywords.test(cleaned) &&
      /^[A-Za-z][A-Za-z.\s'-]+$/.test(cleaned)
    ) {
      const tokenCount = cleaned.split(/\s+/).length;
      if (tokenCount >= 1 && tokenCount <= 4) {
        candidateName = cleaned;
        break;
      }
    }
  }

  const allSectionHeaders = [
    /^(education|academic background|academic qualification|qualifications?)\b/i,
    /^(skills?|technical skills?|core competencies|key skills)\b/i,
    /^(projects?|academic projects?|key projects?|personal projects?)\b/i,
    /^(experience|work experience|employment|internship|internships|professional experience)\b/i,
    /^(certifications?|certificates?|licenses?|achievements?|awards?)\b/i,
    /^(summary|objective|career objective|profile|about me)\b/i,
    /^(languages|hobbies|interests|references|declaration)\b/i,
  ];

  // Education extraction
  const eduSection = extractSectionLines(
    lines,
    [/^(education|academic background|academic qualification|qualifications?)\b/i],
    allSectionHeaders.filter((_, i) => i !== 0)
  );
  const degreeRegex = /\b(MCA|BCA|B\.?Tech|M\.?Tech|B\.?E\.?|M\.?E\.?|B\.?Sc|M\.?Sc|MBA|BBA|Ph\.?D|Bachelor|Master|Diploma|Higher Secondary|12th|10th)\b/i;
  const educationSet = new Set<string>();
  for (const l of eduSection) {
    if (l.length > 4) educationSet.add(l);
  }
  if (educationSet.size === 0) {
    for (const l of lines) {
      if (degreeRegex.test(l) && l.length < 140) {
        educationSet.add(l);
      }
    }
  }
  const education = Array.from(educationSet).slice(0, 6);

  // Projects extraction
  const projectLines = extractSectionLines(
    lines,
    [/^(projects?|academic projects?|key projects?|personal projects?)\b/i],
    allSectionHeaders.filter((_, i) => i !== 2)
  );
  const projects = projectLines.slice(0, 8);

  // Experience extraction
  const expLines = extractSectionLines(
    lines,
    [/^(experience|work experience|employment|internship|internships|professional experience)\b/i],
    allSectionHeaders.filter((_, i) => i !== 3)
  );
  const experience = expLines.slice(0, 8);

  // Certifications extraction
  const certLines = extractSectionLines(
    lines,
    [/^(certifications?|certificates?|licenses?)\b/i],
    allSectionHeaders.filter((_, i) => i !== 4)
  );
  const certifications = certLines.slice(0, 6);

  // Skill extraction using curated taxonomy
  const lowerText = normalizedText.toLowerCase();
  const skillsWithConfidence: ParsedSkill[] = [];

  for (const def of SKILL_TAXONOMY) {
    let matches = 0;
    for (const alias of def.aliases) {
      const needsSpecialBoundary = alias === 'c++' || alias === 'c#' || alias === '.net';
      const pattern = needsSpecialBoundary
        ? new RegExp(`(?:^|[\\s,/|;(])${escapeRegex(alias)}(?=$|[\\s,/|;.)])`, 'gi')
        : new RegExp(`\\b${escapeRegex(alias)}\\b`, 'gi');
      const found = lowerText.match(pattern);
      if (found) matches += found.length;
    }
    if (matches > 0) {
      skillsWithConfidence.push({
        name: def.canonical,
        type: def.type,
        confidence: Math.min(1.0, Number((0.72 + matches * 0.08).toFixed(2))),
      });
    }
  }

  const technicalSkills = skillsWithConfidence.filter((s) => s.type === 'technical').map((s) => s.name);
  const softSkills = skillsWithConfidence.filter((s) => s.type === 'soft').map((s) => s.name);

  return {
    extractedText: normalizedText,
    wordCount: words.length,
    candidateName,
    email: emailMatch ? emailMatch[0] : null,
    phone: validPhone,
    education,
    technicalSkills,
    softSkills,
    skillsWithConfidence,
    projects,
    certifications,
    experience,
  };
}

export function analyzeParsedResume(parsed: ParsedResume): ResumeAnalysisResult {
  const hasContact = (parsed.candidateName ? 1 : 0) + (parsed.email ? 1 : 0) + (parsed.phone ? 1 : 0);
  const completenessScore = Math.round(
    ((hasContact / 3) * 25) +
    (parsed.education.length > 0 ? 20 : 0) +
    (parsed.technicalSkills.length > 0 ? 20 : 0) +
    (parsed.projects.length > 0 ? 15 : 0) +
    (parsed.experience.length > 0 ? 10 : 0) +
    (parsed.certifications.length > 0 ? 10 : 0)
  );

  const technicalScore = Math.min(100, Math.round((parsed.technicalSkills.length / 10) * 100));
  const softSkillScore = Math.min(100, Math.round((parsed.softSkills.length / 4) * 100));
  const projectScore = Math.min(100, parsed.projects.length === 0 ? 0 : Math.round(45 + Math.min(parsed.projects.length, 4) * 13.75));
  const experienceScore = Math.min(100, parsed.experience.length === 0 ? 0 : Math.round(50 + Math.min(parsed.experience.length, 4) * 12.5));
  const educationScore = parsed.education.length > 0 ? Math.min(100, 75 + parsed.education.length * 10) : 0;
  const certificationsScore = parsed.certifications.length > 0 ? Math.min(100, 65 + parsed.certifications.length * 15) : 0;

  const qualityScore = Math.round(
    completenessScore * 0.22 +
    technicalScore * 0.28 +
    softSkillScore * 0.10 +
    projectScore * 0.18 +
    experienceScore * 0.12 +
    educationScore * 0.06 +
    certificationsScore * 0.04
  );

  const strengths: string[] = [];
  if (parsed.technicalSkills.length >= 6) {
    strengths.push(`Strong documented technical toolkit (${parsed.technicalSkills.length} verified skills including ${parsed.technicalSkills.slice(0, 4).join(', ')}).`);
  } else if (parsed.technicalSkills.length > 0) {
    strengths.push(`Identified ${parsed.technicalSkills.length} relevant technical skills (${parsed.technicalSkills.join(', ')}).`);
  }
  if (parsed.projects.length >= 2) {
    strengths.push('Includes dedicated project details demonstrating practical implementation.');
  }
  if (parsed.experience.length > 0) {
    strengths.push('Contains structured work or internship experience history.');
  }
  if (parsed.education.length > 0) {
    strengths.push('Academic qualification section is clearly parsed and documented.');
  }
  if (parsed.wordCount >= 180 && parsed.wordCount <= 900) {
    strengths.push(`Concise, scannable resume length (${parsed.wordCount} words).`);
  }

  const missingInfo: string[] = [];
  if (!parsed.candidateName) missingInfo.push('Candidate full name could not be identified at the top of the resume.');
  if (!parsed.email) missingInfo.push('Email address is missing or unreadable.');
  if (!parsed.phone) missingInfo.push('Phone number was not found.');
  if (parsed.education.length === 0) missingInfo.push('Education details / degree section not detected.');
  if (parsed.projects.length === 0) missingInfo.push('No dedicated Projects section detected.');
  if (parsed.experience.length === 0) missingInfo.push('No Work Experience or Internship section detected.');
  if (parsed.certifications.length === 0) missingInfo.push('No Certifications section detected.');
  if (parsed.softSkills.length === 0) missingInfo.push('No explicit soft skills or collaboration keywords detected.');

  const suggestions: string[] = [];
  if (parsed.technicalSkills.length < 6) {
    suggestions.push('Add a dedicated Technical Skills matrix grouping languages, frameworks, databases, and tooling.');
  }
  if (parsed.projects.length === 0) {
    suggestions.push('Include 2–3 academic or personal projects with stack used and measurable outcomes.');
  }
  if (parsed.softSkills.length < 2) {
    suggestions.push('Highlight collaboration, problem-solving, and communication examples inside bullet points.');
  }
  if (parsed.certifications.length === 0) {
    suggestions.push('List relevant verified certifications or completed coursework credentials if applicable.');
  }
  if (parsed.wordCount < 160) {
    suggestions.push('Expand project and coursework descriptions with concrete technical details (target 250–650 words).');
  } else if (parsed.wordCount > 1000) {
    suggestions.push('Condense verbose sections into sharp, outcome-driven bullet points under 2 pages.');
  }
  if (!/\d+%|\d+\+/.test(parsed.extractedText)) {
    suggestions.push('Quantify achievements using metrics (e.g., latency reduced by 30%, 500+ active records).');
  }

  // Extract top keywords via frequency after stopword filtering
  const freqMap = new Map<string, number>();
  const tokens = parsed.extractedText
    .toLowerCase()
    .replace(/[^a-z0-9+.#\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t) && !/^\d+$/.test(t));

  for (const token of tokens) {
    freqMap.set(token, (freqMap.get(token) ?? 0) + 1);
  }

  const keywords = Array.from(freqMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 14)
    .map(([term, count]) => ({ term, count }));

  return {
    qualityScore,
    completenessScore,
    technicalScore,
    softSkillScore,
    projectScore,
    experienceScore,
    educationScore,
    certificationsScore,
    strengths,
    missingInfo,
    suggestions,
    keywords,
  };
}
