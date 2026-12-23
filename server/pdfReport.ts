import PDFDocument from 'pdfkit';
import type { JobMatchComparison, RoadmapStage } from './nlpMatcher.ts';

export interface PdfReportPayload {
  generatedAt: string;
  resume: {
    filename: string;
    candidateName: string | null;
    email: string | null;
    phone: string | null;
    wordCount: number;
    education: string[];
    projects: string[];
    certifications: string[];
    experience: string[];
    technicalSkills: string[];
    softSkills: string[];
  };
  analysis: {
    qualityScore: number;
    completenessScore: number;
    technicalScore: number;
    softSkillScore: number;
    projectScore: number;
    experienceScore: number;
    strengths: string[];
    missingInfo: string[];
    suggestions: string[];
  } | null;
  prediction: {
    predictedRole: string;
    confidence: number;
    dtPrediction: string;
    topThree: Array<{ role: string; probability: number }>;
    supportingSkills: string[];
  } | null;
  topMatches: JobMatchComparison[];
  roadmap: {
    targetRole: string;
    stages: RoadmapStage[];
  } | null;
}

export function buildPdfReportBuffer(data: PdfReportPayload): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const navy = '#0F172A';
    const slate = '#475569';
    const indigo = '#2563EB';
    const border = '#CBD5E1';

    // Header
    doc.rect(0, 0, doc.page.width, 84).fill(navy);
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(20).text('CareerAI', 48, 24);
    doc.font('Helvetica').fontSize(10).fillColor('#CBD5E1').text('Your Resume. Your Skills. Your Future.', 48, 48);
    doc.fontSize(9).text(`Report Generated: ${new Date(data.generatedAt).toLocaleString()}`, 340, 32, { align: 'right', width: 205 });

    doc.y = 104;
    doc.fillColor(navy);

    const sectionTitle = (title: string) => {
      if (doc.y > 700) doc.addPage();
      doc.moveDown(0.7);
      doc.font('Helvetica-Bold').fontSize(13).fillColor(navy).text(title);
      doc.moveTo(48, doc.y + 3).lineTo(547, doc.y + 3).strokeColor(border).lineWidth(0.75).stroke();
      doc.moveDown(0.5);
      doc.font('Helvetica').fontSize(10).fillColor('#1E293B');
    };

    // 1. Candidate & Resume Summary
    sectionTitle('1. Resume Analysis Summary');
    doc.text(`Source File: ${data.resume.filename} (${data.resume.wordCount} words)`);
    doc.text(`Candidate Name: ${data.resume.candidateName || 'Not provided'}`);
    doc.text(`Email: ${data.resume.email || 'Not provided'}   |   Phone: ${data.resume.phone || 'Not provided'}`);
    doc.text(`Education: ${data.resume.education.length > 0 ? data.resume.education.join(' ; ') : 'Not provided'}`);

    if (data.analysis) {
      doc.moveDown(0.4);
      doc.font('Helvetica-Bold').fillColor(indigo).text(
        `Overall Resume Quality Score: ${data.analysis.qualityScore}/100  (Completeness: ${data.analysis.completenessScore}%, Technical Depth: ${data.analysis.technicalScore}%, Projects: ${data.analysis.projectScore}%)`
      );
      doc.font('Helvetica').fontSize(8.5).fillColor(slate).text(
        'Note: Resume Quality Score measures structural completeness and skill documentation; it does not represent a hiring probability.'
      );
      doc.fontSize(10).fillColor('#1E293B');
    }

    // 2. Extracted Skills
    sectionTitle('2. Extracted Skills');
    doc.font('Helvetica-Bold').text('Technical Skills: ', { continued: true }).font('Helvetica').text(
      data.resume.technicalSkills.length > 0 ? data.resume.technicalSkills.join(', ') : 'None detected'
    );
    doc.moveDown(0.25);
    doc.font('Helvetica-Bold').text('Soft Skills: ', { continued: true }).font('Helvetica').text(
      data.resume.softSkills.length > 0 ? data.resume.softSkills.join(', ') : 'Not provided'
    );

    // 3. Strengths, Missing Info & Suggestions
    if (data.analysis) {
      sectionTitle('3. Diagnostics & Improvement Suggestions');
      if (data.analysis.strengths.length > 0) {
        doc.font('Helvetica-Bold').text('Identified Strengths:');
        doc.font('Helvetica');
        data.analysis.strengths.forEach((s) => doc.text(`• ${s}`, { indent: 10 }));
      }
      if (data.analysis.missingInfo.length > 0) {
        doc.moveDown(0.3);
        doc.font('Helvetica-Bold').text('Missing Information:');
        doc.font('Helvetica');
        data.analysis.missingInfo.forEach((m) => doc.text(`• ${m}`, { indent: 10 }));
      }
      if (data.analysis.suggestions.length > 0) {
        doc.moveDown(0.3);
        doc.font('Helvetica-Bold').text('Improvement Suggestions:');
        doc.font('Helvetica');
        data.analysis.suggestions.forEach((s) => doc.text(`• ${s}`, { indent: 10 }));
      }
    }

    // 4. Career Recommendations (ANN & Decision Tree)
    if (data.prediction) {
      sectionTitle('4. AI Career Recommendations');
      doc.font('Helvetica-Bold').text(
        `Primary ANN Prediction: ${data.prediction.predictedRole} (${data.prediction.confidence}% confidence)`
      );
      doc.font('Helvetica').text(`Decision Tree Baseline Comparison: ${data.prediction.dtPrediction}`);
      doc.text(
        `Top 3 Roles: ${data.prediction.topThree.map((t) => `${t.role} (${t.probability}%)`).join('  ·  ')}`
      );
      doc.text(
        `Supporting Skills: ${data.prediction.supportingSkills.length > 0 ? data.prediction.supportingSkills.join(', ') : 'General profile features'}`
      );
      doc.fontSize(8.5).fillColor(slate).text(
        'Model note: Predictions come from an MLP Neural Network and CART Decision Tree trained on a labeled synthetic dataset (640 profiles).'
      );
      doc.fontSize(10).fillColor('#1E293B');
    }

    // 5. Job Compatibility & Skill Gap Analysis
    if (data.topMatches.length > 0) {
      sectionTitle('5. Job Compatibility & Skill Gap Analysis (TF-IDF + Cosine Similarity)');
      data.topMatches.slice(0, 4).forEach((m, index) => {
        doc.font('Helvetica-Bold').text(
          `${index + 1}. ${m.jobTitle} — Compatibility: ${m.compatibilityPct}% (TF-IDF Cosine: ${m.tfidfCosinePct}%, Skill Coverage: ${m.coveragePct}%)`
        );
        doc.font('Helvetica').text(`   Matched: ${m.matchedSkills.length > 0 ? m.matchedSkills.join(', ') : 'None'}`);
        doc.text(
          `   Missing Technical: ${m.missingTechnicalSkills.length > 0 ? m.missingTechnicalSkills.join(', ') : 'None'}`
        );
        if (m.missingSoftSkills.length > 0) {
          doc.text(`   Missing Soft Skills: ${m.missingSoftSkills.join(', ')}`);
        }
        doc.moveDown(0.25);
      });
    }

    // 6. Personalized Learning Roadmap
    if (data.roadmap) {
      sectionTitle(`6. Personalized Learning Roadmap (${data.roadmap.targetRole})`);
      data.roadmap.stages.forEach((stage) => {
        doc.font('Helvetica-Bold').text(`Stage ${stage.stageNumber}: ${stage.title}`);
        doc.font('Helvetica').fillColor(slate).fontSize(9).text(stage.focusSummary);
        doc.fillColor('#1E293B').fontSize(10);
        stage.milestones.forEach((ms) => {
          doc.text(`• ${ms.task} — ${ms.resourceTitle} (${ms.estimatedHours}h)`, { indent: 12 });
        });
        doc.moveDown(0.3);
      });
    }

    doc.end();
  });
}

export interface MockInterviewPdfPayload {
  generatedAt: string;
  jobTitle: string;
  resumeFilename: string;
  difficulty: string;
  focusMode: string;
  overallScore: number | null;
  questions: Array<{
    index: number;
    category: string;
    topic: string;
    question: string;
    interviewerGoal: string;
    idealAnswer?: string;
  }>;
  answers: Array<{
    questionIndex: number;
    answerText: string;
    score: number;
    strengths: string[];
    improvements: string[];
    sampleStrongAnswer: string;
  }>;
}

export function buildMockInterviewPdfBuffer(data: MockInterviewPdfPayload): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const navy = '#0F172A';
    const slate = '#475569';
    const indigo = '#2563EB';
    const emerald = '#047857';
    const border = '#CBD5E1';

    // Header
    doc.rect(0, 0, doc.page.width, 84).fill(navy);
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(18).text('CareerAI — Mock Interview Answer Guide', 48, 24);
    doc.font('Helvetica').fontSize(10).fillColor('#CBD5E1').text('Tailored Interview Questions & Right Way to Answer', 48, 48);
    doc.fontSize(9).text(`Exported: ${new Date(data.generatedAt).toLocaleString()}`, 340, 32, { align: 'right', width: 205 });

    doc.y = 104;
    doc.fillColor(navy);

    // Overview block
    const diffLabel = data.difficulty ? data.difficulty.charAt(0).toUpperCase() + data.difficulty.slice(1) : 'Medium';
    const focusLabel = data.focusMode ? data.focusMode.charAt(0).toUpperCase() + data.focusMode.slice(1) : 'Mixed';

    doc.font('Helvetica-Bold').fontSize(12).text(`Target Role: ${data.jobTitle}`);
    doc.moveDown(0.25);
    doc.font('Helvetica').fontSize(10).fillColor('#1E293B').text(
      `Difficulty Level: ${diffLabel}   |   Focus Mode: ${focusLabel}   |   Resume: ${data.resumeFilename}`
    );
    doc.text(
      `Questions Answered: ${data.answers.length} / ${data.questions.length}   |   Average Score: ${
        data.overallScore !== null ? `${data.overallScore} / 10` : 'Not scored yet'
      }`
    );
    doc.moveTo(48, doc.y + 6).lineTo(547, doc.y + 6).strokeColor(border).lineWidth(0.75).stroke();
    doc.moveDown(0.9);

    data.questions.forEach((q, idx) => {
      if (doc.y > 650) doc.addPage();
      const evalEntry = data.answers.find((a) => a.questionIndex === q.index);

      doc.font('Helvetica-Bold').fontSize(11.5).fillColor(navy).text(
        `Question ${idx + 1} (${q.category} · ${q.topic})`
      );
      doc.moveDown(0.2);
      doc.font('Helvetica').fontSize(10.5).fillColor('#0F172A').text(q.question);
      doc.moveDown(0.2);
      doc.font('Helvetica').fontSize(9).fillColor(slate).text(`Interviewer Goal: ${q.interviewerGoal}`);
      doc.moveDown(0.35);

      if (evalEntry) {
        doc.font('Helvetica-Bold').fontSize(9.5).fillColor(indigo).text(
          `Your Answer (Score: ${evalEntry.score}/10):`
        );
        doc.font('Helvetica').fontSize(9.5).fillColor('#1E293B').text(evalEntry.answerText, { indent: 8 });
        if (evalEntry.strengths.length > 0) {
          doc.moveDown(0.2);
          doc.font('Helvetica-Bold').fontSize(9).fillColor(emerald).text('Strengths:', { indent: 8 });
          doc.font('Helvetica').fontSize(9).fillColor('#1E293B');
          evalEntry.strengths.forEach((s) => doc.text(`• ${s}`, { indent: 16 }));
        }
        if (evalEntry.improvements.length > 0) {
          doc.moveDown(0.2);
          doc.font('Helvetica-Bold').fontSize(9).fillColor('#B45309').text('Improvements:', { indent: 8 });
          doc.font('Helvetica').fontSize(9).fillColor('#1E293B');
          evalEntry.improvements.forEach((imp) => doc.text(`• ${imp}`, { indent: 16 }));
        }
        doc.moveDown(0.25);
      } else {
        doc.font('Helvetica-Oblique').fontSize(9).fillColor(slate).text('Your Answer: Not answered yet.');
        doc.moveDown(0.25);
      }

      const rightAnswer =
        (evalEntry?.sampleStrongAnswer && evalEntry.sampleStrongAnswer.trim()) ||
        (q.idealAnswer && q.idealAnswer.trim()) ||
        `Structure your answer using specific technical examples and measurable outcomes aligned with: ${q.interviewerGoal}`;

      doc.font('Helvetica-Bold').fontSize(9.5).fillColor(emerald).text('Right Way to Answer:');
      doc.font('Helvetica').fontSize(9.5).fillColor('#0F172A').text(rightAnswer, { indent: 8 });

      doc.moveDown(0.5);
      doc.moveTo(48, doc.y).lineTo(547, doc.y).strokeColor('#E2E8F0').lineWidth(0.5).stroke();
      doc.moveDown(0.6);
    });

    doc.end();
  });
}
