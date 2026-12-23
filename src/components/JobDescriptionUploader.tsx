import { useState, type FormEvent } from 'react';
import { AlertCircle, Briefcase, Upload } from 'lucide-react';
import type { JobDescription } from '../types';

export function JobDescriptionUploaderCard({
  title = 'Upload or Paste a Job Description',
  subtitle = 'Upload a .pdf or .txt job description (max 5 MB) or paste the role requirements below to extract skills and match against your resume.',
  onUploadJobDescription,
  onUploaded,
  onCancel,
}: {
  title?: string;
  subtitle?: string;
  onUploadJobDescription: (formData: FormData) => Promise<JobDescription | null>;
  onUploaded?: (job: JobDescription) => void;
  onCancel?: () => void;
}) {
  const [jdTitle, setJdTitle] = useState('');
  const [jdCompany, setJdCompany] = useState('');
  const [jdText, setJdText] = useState('');
  const [jdFile, setJdFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (jdFile) {
      const lower = jdFile.name.toLowerCase();
      if (!lower.endsWith('.pdf') && !lower.endsWith('.txt')) {
        setError('Only .pdf or .txt files are supported for Job Description upload.');
        return;
      }
      if (jdFile.size === 0) {
        setError('Selected job description file is empty.');
        return;
      }
      if (jdFile.size > 5 * 1024 * 1024) {
        setError('Job description file exceeds the 5 MB limit.');
        return;
      }
    }

    if (!jdFile && jdText.trim().length < 20) {
      setError('Please upload a .pdf or .txt job description or paste at least 20 characters of text.');
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      if (jdTitle.trim()) fd.append('title', jdTitle.trim());
      if (jdCompany.trim()) fd.append('company', jdCompany.trim());
      if (jdText.trim()) fd.append('description', jdText.trim());
      if (jdFile) fd.append('jdFile', jdFile);

      const created = await onUploadJobDescription(fd);
      setJdTitle('');
      setJdCompany('');
      setJdText('');
      setJdFile(null);
      if (created && onUploaded) {
        onUploaded(created);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save job description.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-blue-600 shrink-0" />
            <span>{title}</span>
          </h2>
          <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 whitespace-nowrap"
          >
            Close
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Job Role Title (optional)
          </label>
          <input
            type="text"
            value={jdTitle}
            onChange={(e) => setJdTitle(e.target.value)}
            placeholder="e.g., Backend Python Engineer"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Company Name (optional)
          </label>
          <input
            type="text"
            value={jdCompany}
            onChange={(e) => setJdCompany(e.target.value)}
            placeholder="e.g., Acme Systems"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">
          Option A: Upload Job Description File (.pdf or .txt, max 5 MB)
        </label>
        <input
          type="file"
          accept=".pdf,.txt,application/pdf,text/plain"
          onChange={(e) => setJdFile(e.target.files?.[0] ?? null)}
          className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border file:border-slate-300 file:bg-slate-50 file:px-4 file:py-2 file:text-xs file:font-medium file:text-slate-800 hover:file:bg-slate-100"
        />
        {jdFile && (
          <p className="mt-1 text-xs text-slate-600">
            Selected: <span className="font-medium text-slate-900">{jdFile.name}</span>
          </p>
        )}
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">
          Option B: Or Paste Full Job Description Text
        </label>
        <textarea
          rows={4}
          value={jdText}
          onChange={(e) => setJdText(e.target.value)}
          placeholder="Paste responsibilities, required technical stack, and soft skills here..."
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
        />
      </div>

      <div className="flex justify-end gap-3">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={uploading}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
        >
          <Upload className="w-4 h-4" />
          <span>{uploading ? 'Saving Job Description...' : 'Save Job Description'}</span>
        </button>
      </div>
    </form>
  );
}
