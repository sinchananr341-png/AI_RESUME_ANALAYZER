export async function apiRequest<T>(
  path: string,
  token: string | null,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorMessage = `Request failed (${response.status})`;
    try {
      const errBody = (await response.json()) as { error?: string };
      if (errBody.error) errorMessage = errBody.error;
    } catch {
      // ignore non-json error bodies
    }
    throw new Error(errorMessage);
  }

  return (await response.json()) as T;
}

export async function downloadPdfReport(
  resumeId: number,
  filename: string,
  token: string
): Promise<void> {
  const response = await fetch(`/api/reports/${resumeId}/pdf`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    let message = 'Unable to download PDF report.';
    try {
      const data = (await response.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // ignore
    }
    throw new Error(message);
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `CareerAI_Report_${filename.replace(/\.pdf$/i, '')}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export async function downloadMockInterviewPdf(
  sessionId: number,
  jobTitle: string,
  difficulty: string,
  token: string
): Promise<void> {
  const response = await fetch(`/api/mock-interview/${sessionId}/pdf`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    let message = 'Unable to download Mock Interview Q&A PDF.';
    try {
      const data = (await response.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // ignore
    }
    throw new Error(message);
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  const safeTitle = jobTitle.replace(/[^a-z0-9_-]+/gi, '_').slice(0, 40);
  anchor.download = `CareerAI_MockInterview_${safeTitle}_${difficulty}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

