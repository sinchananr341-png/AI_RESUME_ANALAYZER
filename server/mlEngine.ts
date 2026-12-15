import fs from 'fs';
import path from 'path';
import type { ParsedResume } from './resumeParser.ts';

export const CAREER_CATEGORIES = [
  'Python Developer',
  'Web Developer',
  'Django Developer',
  'Data Analyst',
  'Software Tester',
  'Java Developer',
  'UI/UX Designer',
  'Machine Learning Engineer',
] as const;

export type CareerCategory = (typeof CAREER_CATEGORIES)[number];

// Curated feature vocabulary for both Decision Tree & Artificial Neural Network
export const MODEL_FEATURE_SKILLS = [
  'Python', 'OOP', 'Django', 'Django REST Framework', 'Flask', 'FastAPI',
  'JavaScript', 'TypeScript', 'React', 'HTML5', 'CSS3', 'Node.js', 'Tailwind CSS',
  'SQL', 'PostgreSQL', 'MySQL', 'MongoDB', 'Git', 'Docker', 'REST API',
  'Pandas', 'NumPy', 'Excel', 'Power BI', 'Tableau', 'Statistics', 'Data Visualization', 'Matplotlib',
  'Manual Testing', 'Selenium', 'Pytest', 'API Testing', 'Postman', 'Jira',
  'Java', 'Spring Boot', 'Hibernate', 'Maven', 'JUnit',
  'Figma', 'Wireframing', 'Prototyping', 'User Research', 'Design Systems', 'Accessibility', 'Typography', 'Usability Testing',
  'Machine Learning', 'Scikit-learn', 'TensorFlow', 'Keras', 'NLP', 'Deep Learning',
] as const;

const ROLE_SKILL_PROFILES: Record<CareerCategory, { core: string[]; secondary: string[] }> = {
  'Python Developer': {
    core: ['Python', 'OOP', 'REST API', 'SQL', 'Git'],
    secondary: ['PostgreSQL', 'Flask', 'FastAPI', 'Docker', 'Pytest', 'Pandas'],
  },
  'Web Developer': {
    core: ['HTML5', 'CSS3', 'JavaScript', 'React', 'Git'],
    secondary: ['TypeScript', 'Node.js', 'REST API', 'Tailwind CSS', 'SQL', 'MongoDB'],
  },
  'Django Developer': {
    core: ['Python', 'Django', 'Django REST Framework', 'PostgreSQL', 'SQL'],
    secondary: ['HTML5', 'CSS3', 'JavaScript', 'Git', 'Docker', 'REST API'],
  },
  'Data Analyst': {
    core: ['SQL', 'Python', 'Pandas', 'Excel', 'Statistics'],
    secondary: ['NumPy', 'Power BI', 'Tableau', 'Data Visualization', 'Matplotlib', 'MySQL'],
  },
  'Software Tester': {
    core: ['Manual Testing', 'Selenium', 'API Testing', 'Postman', 'Jira'],
    secondary: ['Pytest', 'SQL', 'Git', 'Java', 'Python', 'JUnit'],
  },
  'Java Developer': {
    core: ['Java', 'Spring Boot', 'Hibernate', 'SQL', 'OOP'],
    secondary: ['MySQL', 'REST API', 'Git', 'Maven', 'JUnit', 'Docker'],
  },
  'UI/UX Designer': {
    core: ['Figma', 'Wireframing', 'Prototyping', 'User Research', 'Design Systems'],
    secondary: ['HTML5', 'CSS3', 'Accessibility', 'Typography', 'Usability Testing'],
  },
  'Machine Learning Engineer': {
    core: ['Python', 'Machine Learning', 'Scikit-learn', 'TensorFlow', 'NLP'],
    secondary: ['Keras', 'Deep Learning', 'Pandas', 'NumPy', 'SQL', 'Matplotlib'],
  },
};

interface SyntheticSample {
  features: number[]; // Binary skill indicators + normalized projectScore + normalized eduScore
  labelIndex: number;
  label: CareerCategory;
}

interface DecisionTreeNode {
  isLeaf: boolean;
  predictedClass?: number;
  classProbs?: number[];
  featureIndex?: number;
  threshold?: number;
  left?: DecisionTreeNode;
  right?: DecisionTreeNode;
}

interface AnnWeights {
  inputSize: number;
  hidden1Size: number;
  hidden2Size: number;
  outputSize: number;
  w1: number[][];
  b1: number[];
  w2: number[][];
  b2: number[];
  w3: number[][];
  b3: number[];
  epochs: number;
  finalTrainLoss: number;
}

export interface ModelEvaluationMetrics {
  datasetName: string;
  isSynthetic: boolean;
  totalSamples: number;
  trainSamples: number;
  testSamples: number;
  splitRatio: string;
  limitationNote: string;
  decisionTree: {
    accuracy: number;
    precision: number;
    recall: number;
    f1Score: number;
  };
  ann: {
    architecture: string;
    epochs: number;
    finalTrainLoss: number;
    accuracy: number;
    precision: number;
    recall: number;
    f1Score: number;
  };
  perClassMetrics: Array<{
    category: CareerCategory;
    annPrecision: number;
    annRecall: number;
    annF1: number;
    dtF1: number;
    support: number;
  }>;
  trainedAt: string;
}

interface SavedModelsBundle {
  featureNames: string[];
  categories: CareerCategory[];
  decisionTree: DecisionTreeNode;
  ann: AnnWeights;
  evaluation: ModelEvaluationMetrics;
}

export interface CareerPredictionResult {
  predictedRole: CareerCategory;
  confidence: number;
  topThree: Array<{ role: CareerCategory; probability: number }>;
  supportingSkills: string[];
  dtPrediction: { role: CareerCategory; confidence: number };
  annPrediction: { role: CareerCategory; confidence: number };
  evaluation: ModelEvaluationMetrics;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATASET_PATH = path.resolve(DATA_DIR, 'synthetic_career_dataset.json');
const MODELS_PATH = path.resolve(DATA_DIR, 'trained_models.json');

// Deterministic PRNG (Mulberry32) so dataset generation & training split are reproducible
function createPrng(seed: number) {
  let a = seed;
  return function next(): number {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateSyntheticDataset(): SyntheticSample[] {
  const rand = createPrng(20261215);
  const samples: SyntheticSample[] = [];
  const featureIdx = new Map<string, number>();
  MODEL_FEATURE_SKILLS.forEach((s, i) => featureIdx.set(s, i));
  const numSkills = MODEL_FEATURE_SKILLS.length;

  // 80 samples per category = 640 labeled synthetic profiles
  for (let cIdx = 0; cIdx < CAREER_CATEGORIES.length; cIdx++) {
    const category = CAREER_CATEGORIES[cIdx];
    const profile = ROLE_SKILL_PROFILES[category];

    for (let n = 0; n < 80; n++) {
      const vec = new Array<number>(numSkills + 2).fill(0);

      // Core skills appear with 75-92% probability
      for (const skill of profile.core) {
        const idx = featureIdx.get(skill);
        if (idx !== undefined && rand() < 0.82) {
          vec[idx] = 1;
        }
      }
      // Guarantee at least 2 core skills so sample isn't blank
      const guaranteed1 = featureIdx.get(profile.core[n % profile.core.length]);
      const guaranteed2 = featureIdx.get(profile.core[(n + 1) % profile.core.length]);
      if (guaranteed1 !== undefined) vec[guaranteed1] = 1;
      if (guaranteed2 !== undefined) vec[guaranteed2] = 1;

      // Secondary skills appear with 45% probability
      for (const skill of profile.secondary) {
        const idx = featureIdx.get(skill);
        if (idx !== undefined && rand() < 0.45) {
          vec[idx] = 1;
        }
      }

      // Realistic cross-domain noise (6% chance of adjacent skills)
      for (let i = 0; i < numSkills; i++) {
        if (vec[i] === 0 && rand() < 0.055) {
          vec[i] = 1;
        }
      }

      // Normalized project richness & education tier features
      vec[numSkills] = Number((0.4 + rand() * 0.6).toFixed(3));
      vec[numSkills + 1] = Number((0.5 + rand() * 0.5).toFixed(3));

      samples.push({ features: vec, labelIndex: cIdx, label: category });
    }
  }

  return samples;
}

// Stratified 80/20 split
function trainTestSplit(samples: SyntheticSample[]): { train: SyntheticSample[]; test: SyntheticSample[] } {
  const rand = createPrng(99173);
  const train: SyntheticSample[] = [];
  const test: SyntheticSample[] = [];

  for (let c = 0; c < CAREER_CATEGORIES.length; c++) {
    const classSamples = samples.filter((s) => s.labelIndex === c);
    for (let i = classSamples.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [classSamples[i], classSamples[j]] = [classSamples[j], classSamples[i]];
    }
    const splitIdx = Math.floor(classSamples.length * 0.8);
    train.push(...classSamples.slice(0, splitIdx));
    test.push(...classSamples.slice(splitIdx));
  }

  return { train, test };
}

// --- CART Decision Tree Classifier ---
function giniImpurity(samples: SyntheticSample[], numClasses: number): number {
  if (samples.length === 0) return 0;
  const counts = new Array<number>(numClasses).fill(0);
  for (const s of samples) counts[s.labelIndex]++;
  let sumSq = 0;
  for (const c of counts) {
    const p = c / samples.length;
    sumSq += p * p;
  }
  return 1 - sumSq;
}

function buildDecisionTree(
  samples: SyntheticSample[],
  numClasses: number,
  depth: number,
  maxDepth: number,
  minSamplesSplit: number
): DecisionTreeNode {
  const counts = new Array<number>(numClasses).fill(0);
  for (const s of samples) counts[s.labelIndex]++;
  const probs = counts.map((c) => Number((c / Math.max(1, samples.length)).toFixed(4)));
  const predictedClass = counts.indexOf(Math.max(...counts));

  if (depth >= maxDepth || samples.length < minSamplesSplit || giniImpurity(samples, numClasses) === 0) {
    return { isLeaf: true, predictedClass, classProbs: probs };
  }

  const numFeatures = samples[0].features.length;
  let bestGain = 0;
  let bestFeature = -1;
  let bestThreshold = 0.5;
  const parentGini = giniImpurity(samples, numClasses);

  for (let f = 0; f < numFeatures; f++) {
    const thresholds = f < MODEL_FEATURE_SKILLS.length ? [0.5] : [0.55, 0.75];
    for (const threshold of thresholds) {
      const left: SyntheticSample[] = [];
      const right: SyntheticSample[] = [];
      for (const s of samples) {
        if (s.features[f] <= threshold) left.push(s);
        else right.push(s);
      }
      if (left.length === 0 || right.length === 0) continue;
      const weightedGini =
        (left.length / samples.length) * giniImpurity(left, numClasses) +
        (right.length / samples.length) * giniImpurity(right, numClasses);
      const gain = parentGini - weightedGini;
      if (gain > bestGain) {
        bestGain = gain;
        bestFeature = f;
        bestThreshold = threshold;
      }
    }
  }

  if (bestFeature === -1 || bestGain <= 0.001) {
    return { isLeaf: true, predictedClass, classProbs: probs };
  }

  const leftSamples = samples.filter((s) => s.features[bestFeature] <= bestThreshold);
  const rightSamples = samples.filter((s) => s.features[bestFeature] > bestThreshold);

  return {
    isLeaf: false,
    featureIndex: bestFeature,
    threshold: bestThreshold,
    left: buildDecisionTree(leftSamples, numClasses, depth + 1, maxDepth, minSamplesSplit),
    right: buildDecisionTree(rightSamples, numClasses, depth + 1, maxDepth, minSamplesSplit),
  };
}

function predictDecisionTree(node: DecisionTreeNode, features: number[]): { classIdx: number; probs: number[] } {
  let curr = node;
  while (!curr.isLeaf && curr.featureIndex !== undefined && curr.threshold !== undefined) {
    curr = features[curr.featureIndex] <= curr.threshold ? curr.left! : curr.right!;
  }
  return {
    classIdx: curr.predictedClass ?? 0,
    probs: curr.classProbs ?? [],
  };
}

// --- Artificial Neural Network (2-Hidden-Layer MLP with Backpropagation) ---
function relu(x: number): number {
  return x > 0 ? x : 0;
}

function softmax(logits: number[]): number[] {
  const maxLogit = Math.max(...logits);
  const exps = logits.map((v) => Math.exp(v - maxLogit));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / Math.max(1e-12, sum));
}

function initMatrix(rows: number, cols: number, rand: () => number, scale: number): number[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => (rand() * 2 - 1) * scale)
  );
}

function trainAnn(trainSamples: SyntheticSample[], inputSize: number, outputSize: number): AnnWeights {
  const rand = createPrng(424242);
  const hidden1Size = 32;
  const hidden2Size = 16;

  const w1 = initMatrix(inputSize, hidden1Size, rand, Math.sqrt(2 / inputSize));
  const b1 = new Array<number>(hidden1Size).fill(0);
  const w2 = initMatrix(hidden1Size, hidden2Size, rand, Math.sqrt(2 / hidden1Size));
  const b2 = new Array<number>(hidden2Size).fill(0);
  const w3 = initMatrix(hidden2Size, outputSize, rand, Math.sqrt(2 / hidden2Size));
  const b3 = new Array<number>(outputSize).fill(0);

  const epochs = 45;
  const lr = 0.035;
  const l2 = 0.0005;
  let finalTrainLoss = 0;

  const order = trainSamples.map((_, i) => i);

  for (let epoch = 0; epoch < epochs; epoch++) {
    // Shuffle sample order each epoch
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }

    let epochLoss = 0;
    for (const idx of order) {
      const sample = trainSamples[idx];
      const x = sample.features;

      // Forward pass
      const z1 = new Array<number>(hidden1Size);
      const a1 = new Array<number>(hidden1Size);
      for (let j = 0; j < hidden1Size; j++) {
        let sum = b1[j];
        for (let i = 0; i < inputSize; i++) sum += x[i] * w1[i][j];
        z1[j] = sum;
        a1[j] = relu(sum);
      }

      const z2 = new Array<number>(hidden2Size);
      const a2 = new Array<number>(hidden2Size);
      for (let k = 0; k < hidden2Size; k++) {
        let sum = b2[k];
        for (let j = 0; j < hidden1Size; j++) sum += a1[j] * w2[j][k];
        z2[k] = sum;
        a2[k] = relu(sum);
      }

      const logits = new Array<number>(outputSize);
      for (let c = 0; c < outputSize; c++) {
        let sum = b3[c];
        for (let k = 0; k < hidden2Size; k++) sum += a2[k] * w3[k][c];
        logits[c] = sum;
      }

      const probs = softmax(logits);
      epochLoss += -Math.log(Math.max(1e-12, probs[sample.labelIndex]));

      // Backward pass (Cross-Entropy + Softmax derivative)
      const dLogits = probs.map((p, c) => (c === sample.labelIndex ? p - 1 : p));

      const da2 = new Array<number>(hidden2Size).fill(0);
      for (let k = 0; k < hidden2Size; k++) {
        for (let c = 0; c < outputSize; c++) {
          da2[k] += dLogits[c] * w3[k][c];
          w3[k][c] -= lr * (a2[k] * dLogits[c] + l2 * w3[k][c]);
        }
      }
      for (let c = 0; c < outputSize; c++) b3[c] -= lr * dLogits[c];

      const dz2 = da2.map((g, k) => (z2[k] > 0 ? g : 0));
      const da1 = new Array<number>(hidden1Size).fill(0);
      for (let j = 0; j < hidden1Size; j++) {
        for (let k = 0; k < hidden2Size; k++) {
          da1[j] += dz2[k] * w2[j][k];
          w2[j][k] -= lr * (a1[j] * dz2[k] + l2 * w2[j][k]);
        }
      }
      for (let k = 0; k < hidden2Size; k++) b2[k] -= lr * dz2[k];

      const dz1 = da1.map((g, j) => (z1[j] > 0 ? g : 0));
      for (let i = 0; i < inputSize; i++) {
        if (x[i] === 0) continue;
        for (let j = 0; j < hidden1Size; j++) {
          w1[i][j] -= lr * (x[i] * dz1[j] + l2 * w1[i][j]);
        }
      }
      for (let j = 0; j < hidden1Size; j++) b1[j] -= lr * dz1[j];
    }

    finalTrainLoss = Number((epochLoss / trainSamples.length).toFixed(4));
  }

  return {
    inputSize,
    hidden1Size,
    hidden2Size,
    outputSize,
    w1,
    b1,
    w2,
    b2,
    w3,
    b3,
    epochs,
    finalTrainLoss,
  };
}

function predictAnn(ann: AnnWeights, x: number[]): { classIdx: number; probs: number[] } {
  const a1 = new Array<number>(ann.hidden1Size);
  for (let j = 0; j < ann.hidden1Size; j++) {
    let sum = ann.b1[j];
    for (let i = 0; i < ann.inputSize; i++) sum += x[i] * ann.w1[i][j];
    a1[j] = relu(sum);
  }

  const a2 = new Array<number>(ann.hidden2Size);
  for (let k = 0; k < ann.hidden2Size; k++) {
    let sum = ann.b2[k];
    for (let j = 0; j < ann.hidden1Size; j++) sum += a1[j] * ann.w2[j][k];
    a2[k] = relu(sum);
  }

  const logits = new Array<number>(ann.outputSize);
  for (let c = 0; c < ann.outputSize; c++) {
    let sum = ann.b3[c];
    for (let k = 0; k < ann.hidden2Size; k++) sum += a2[k] * ann.w3[k][c];
    logits[c] = sum;
  }

  const probs = softmax(logits);
  const classIdx = probs.indexOf(Math.max(...probs));
  return { classIdx, probs };
}

function computeClassificationMetrics(yTrue: number[], yPred: number[], numClasses: number) {
  let correct = 0;
  const perClass = Array.from({ length: numClasses }, () => ({ tp: 0, fp: 0, fn: 0, support: 0 }));

  for (let i = 0; i < yTrue.length; i++) {
    const t = yTrue[i];
    const p = yPred[i];
    perClass[t].support++;
    if (t === p) {
      correct++;
      perClass[t].tp++;
    } else {
      perClass[p].fp++;
      perClass[t].fn++;
    }
  }

  const classStats = perClass.map((c) => {
    const precision = c.tp + c.fp > 0 ? c.tp / (c.tp + c.fp) : 0;
    const recall = c.tp + c.fn > 0 ? c.tp / (c.tp + c.fn) : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    return {
      precision: Number((precision * 100).toFixed(1)),
      recall: Number((recall * 100).toFixed(1)),
      f1: Number((f1 * 100).toFixed(1)),
      support: c.support,
    };
  });

  const macroPrecision = Number((classStats.reduce((s, c) => s + c.precision, 0) / numClasses).toFixed(1));
  const macroRecall = Number((classStats.reduce((s, c) => s + c.recall, 0) / numClasses).toFixed(1));
  const macroF1 = Number((classStats.reduce((s, c) => s + c.f1, 0) / numClasses).toFixed(1));
  const accuracy = Number(((correct / Math.max(1, yTrue.length)) * 100).toFixed(1));

  return { accuracy, macroPrecision, macroRecall, macroF1, classStats };
}

let cachedBundle: SavedModelsBundle | null = null;

export function trainAndSaveModels(forceRetrain = false): SavedModelsBundle {
  if (!forceRetrain && cachedBundle) return cachedBundle;

  if (!forceRetrain && fs.existsSync(MODELS_PATH)) {
    try {
      const loaded = JSON.parse(fs.readFileSync(MODELS_PATH, 'utf8')) as SavedModelsBundle;
      if (loaded.featureNames?.length === MODEL_FEATURE_SKILLS.length + 2) {
        cachedBundle = loaded;
        return loaded;
      }
    } catch {
      // Re-train cleanly if cache is corrupted
    }
  }

  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

  const dataset = generateSyntheticDataset();
  fs.writeFileSync(
    DATASET_PATH,
    JSON.stringify({
      description: 'Synthetic labeled resume feature dataset generated for CareerAI Decision Tree & ANN training',
      isSynthetic: true,
      categories: CAREER_CATEGORIES,
      features: [...MODEL_FEATURE_SKILLS, 'project_richness_norm', 'education_norm'],
      sampleCount: dataset.length,
      samples: dataset.slice(0, 640),
    }, null, 2)
  );

  const { train, test } = trainTestSplit(dataset);
  const numClasses = CAREER_CATEGORIES.length;
  const inputSize = MODEL_FEATURE_SKILLS.length + 2;

  const decisionTree = buildDecisionTree(train, numClasses, 0, 8, 4);
  const ann = trainAnn(train, inputSize, numClasses);

  const yTrue = test.map((s) => s.labelIndex);
  const dtPreds = test.map((s) => predictDecisionTree(decisionTree, s.features).classIdx);
  const annPreds = test.map((s) => predictAnn(ann, s.features).classIdx);

  const dtMetrics = computeClassificationMetrics(yTrue, dtPreds, numClasses);
  const annMetrics = computeClassificationMetrics(yTrue, annPreds, numClasses);

  const evaluation: ModelEvaluationMetrics = {
    datasetName: 'CareerAI Synthetic Resume Feature Dataset (640 Profiles)',
    isSynthetic: true,
    totalSamples: dataset.length,
    trainSamples: train.length,
    testSamples: test.length,
    splitRatio: '80% Train / 20% Stratified Test',
    limitationNote:
      'Models are trained on a synthetic labeled feature dataset generated from domain skill distributions (80 profiles per role). Real-world hiring outcomes depend on interview performance, domain context, and recruiter criteria not captured by synthetic training data.',
    decisionTree: {
      accuracy: dtMetrics.accuracy,
      precision: dtMetrics.macroPrecision,
      recall: dtMetrics.macroRecall,
      f1Score: dtMetrics.macroF1,
    },
    ann: {
      architecture: `MLP (${inputSize} -> 32 ReLU -> 16 ReLU -> ${numClasses} Softmax)`,
      epochs: ann.epochs,
      finalTrainLoss: ann.finalTrainLoss,
      accuracy: annMetrics.accuracy,
      precision: annMetrics.macroPrecision,
      recall: annMetrics.macroRecall,
      f1Score: annMetrics.macroF1,
    },
    perClassMetrics: CAREER_CATEGORIES.map((cat, idx) => ({
      category: cat,
      annPrecision: annMetrics.classStats[idx].precision,
      annRecall: annMetrics.classStats[idx].recall,
      annF1: annMetrics.classStats[idx].f1,
      dtF1: dtMetrics.classStats[idx].f1,
      support: annMetrics.classStats[idx].support,
    })),
    trainedAt: new Date().toISOString(),
  };

  const bundle: SavedModelsBundle = {
    featureNames: [...MODEL_FEATURE_SKILLS, 'project_richness_norm', 'education_norm'],
    categories: [...CAREER_CATEGORIES],
    decisionTree,
    ann,
    evaluation,
  };

  fs.writeFileSync(MODELS_PATH, JSON.stringify(bundle));
  cachedBundle = bundle;
  return bundle;
}

export function predictCareerForResume(parsed: ParsedResume): CareerPredictionResult {
  const bundle = trainAndSaveModels();
  const skillSet = new Set(parsed.technicalSkills.map((s) => s.toLowerCase()));
  const textLower = parsed.extractedText.toLowerCase();

  const features = new Array<number>(MODEL_FEATURE_SKILLS.length + 2).fill(0);
  const activeSkills: string[] = [];

  MODEL_FEATURE_SKILLS.forEach((skill, idx) => {
    if (skillSet.has(skill.toLowerCase()) || textLower.includes(skill.toLowerCase())) {
      features[idx] = 1;
      activeSkills.push(skill);
    }
  });

  features[MODEL_FEATURE_SKILLS.length] = Math.min(1, parsed.projects.length / 4);
  features[MODEL_FEATURE_SKILLS.length + 1] = parsed.education.length > 0 ? 0.85 : 0.4;

  const dtResult = predictDecisionTree(bundle.decisionTree, features);
  const annResult = predictAnn(bundle.ann, features);

  const ranked = annResult.probs
    .map((p, idx) => ({
      role: bundle.categories[idx],
      probability: Number((p * 100).toFixed(1)),
    }))
    .sort((a, b) => b.probability - a.probability);

  const predictedRole = ranked[0].role;
  const roleProfile = ROLE_SKILL_PROFILES[predictedRole];
  const supportingSkills = activeSkills.filter(
    (s) => roleProfile.core.includes(s) || roleProfile.secondary.includes(s)
  );

  const dtTopProb = dtResult.probs[dtResult.classIdx] ?? 0.5;

  return {
    predictedRole,
    confidence: ranked[0].probability,
    topThree: ranked.slice(0, 3),
    supportingSkills: supportingSkills.length > 0 ? supportingSkills : activeSkills.slice(0, 5),
    dtPrediction: {
      role: bundle.categories[dtResult.classIdx],
      confidence: Number((dtTopProb * 100).toFixed(1)),
    },
    annPrediction: {
      role: predictedRole,
      confidence: ranked[0].probability,
    },
    evaluation: bundle.evaluation,
  };
}
