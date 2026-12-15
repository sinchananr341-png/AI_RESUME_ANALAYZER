import {
  Chart as ChartJS,
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import type { JobMatchComparison, ModelEvaluationMetrics, ResumeAnalysisData } from '../types';

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend
);

export function ScoreBreakdownBarChart({ analysis }: { analysis: ResumeAnalysisData }) {
  const data = {
    labels: ['Completeness', 'Technical', 'Projects', 'Experience', 'Soft Skills', 'Education', 'Certifications'],
    datasets: [
      {
        label: 'Section Score (%)',
        data: [
          analysis.completeness_score,
          analysis.technical_score,
          analysis.project_score,
          analysis.experience_score,
          analysis.soft_skill_score,
          analysis.education_score,
          analysis.certifications_score,
        ],
        backgroundColor: '#1E3A8A',
        borderRadius: 4,
        barThickness: 22,
      },
    ],
  };

  return (
    <div className="h-64 w-full">
      <Bar
        data={data}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
          },
          scales: {
            y: {
              beginAtZero: true,
              max: 100,
              grid: { color: '#F1F5F9' },
              ticks: { color: '#64748B', font: { size: 11 } },
            },
            x: {
              grid: { display: false },
              ticks: { color: '#334155', font: { size: 11 } },
            },
          },
        }}
      />
    </div>
  );
}

export function JobCompatibilityBarChart({ matches }: { matches: JobMatchComparison[] }) {
  const sliced = matches.slice(0, 8);
  const data = {
    labels: sliced.map((m) => m.jobTitle),
    datasets: [
      {
        label: 'Overall Compatibility (%)',
        data: sliced.map((m) => m.compatibilityPct),
        backgroundColor: '#2563EB',
        borderRadius: 4,
      },
      {
        label: 'TF-IDF Cosine (%)',
        data: sliced.map((m) => m.tfidfCosinePct),
        backgroundColor: '#94A3B8',
        borderRadius: 4,
      },
    ],
  };

  return (
    <div className="h-72 w-full">
      <Bar
        data={data}
        options={{
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'bottom',
              labels: { boxWidth: 12, color: '#334155', font: { size: 11 } },
            },
          },
          scales: {
            x: {
              beginAtZero: true,
              max: 100,
              grid: { color: '#F1F5F9' },
              ticks: { color: '#64748B', font: { size: 11 } },
            },
            y: {
              grid: { display: false },
              ticks: { color: '#0F172A', font: { size: 11 } },
            },
          },
        }}
      />
    </div>
  );
}

export function SkillCoverageDoughnutChart({
  matchedCount,
  missingTechCount,
  missingSoftCount,
}: {
  matchedCount: number;
  missingTechCount: number;
  missingSoftCount: number;
}) {
  const data = {
    labels: ['Matched Skills', 'Missing Technical', 'Missing Soft Skills'],
    datasets: [
      {
        data: [matchedCount, missingTechCount, missingSoftCount],
        backgroundColor: ['#0F172A', '#2563EB', '#CBD5E1'],
        borderColor: '#FFFFFF',
        borderWidth: 2,
      },
    ],
  };

  return (
    <div className="h-60 w-full flex items-center justify-center">
      <Doughnut
        data={data}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          cutout: '64%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: { boxWidth: 12, color: '#334155', font: { size: 11 } },
            },
          },
        }}
      />
    </div>
  );
}

export function ModelComparisonBarChart({ evaluation }: { evaluation: ModelEvaluationMetrics }) {
  const data = {
    labels: ['Accuracy', 'Precision', 'Recall', 'F1-Score'],
    datasets: [
      {
        label: 'Artificial Neural Network (ANN)',
        data: [
          evaluation.ann.accuracy,
          evaluation.ann.precision,
          evaluation.ann.recall,
          evaluation.ann.f1Score,
        ],
        backgroundColor: '#2563EB',
        borderRadius: 4,
      },
      {
        label: 'Decision Tree Classifier',
        data: [
          evaluation.decisionTree.accuracy,
          evaluation.decisionTree.precision,
          evaluation.decisionTree.recall,
          evaluation.decisionTree.f1Score,
        ],
        backgroundColor: '#0F172A',
        borderRadius: 4,
      },
    ],
  };

  return (
    <div className="h-64 w-full">
      <Bar
        data={data}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'bottom',
              labels: { boxWidth: 12, color: '#334155', font: { size: 11 } },
            },
          },
          scales: {
            y: {
              beginAtZero: true,
              max: 100,
              grid: { color: '#F1F5F9' },
              ticks: { color: '#64748B', font: { size: 11 } },
            },
            x: {
              grid: { display: false },
              ticks: { color: '#0F172A', font: { size: 11 } },
            },
          },
        }}
      />
    </div>
  );
}
