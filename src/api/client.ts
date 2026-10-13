import type {
  Card,
  ProfileResponse,
  Project,
  ProjectSummary,
  Session,
  SessionSubmission,
  Settings,
} from '@shared/types';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body?.error ?? res.statusText, res.status);
  return body as T;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export const api = {
  listProjects: () => request<ProjectSummary[]>('/api/projects'),
  getProject: (id: string) => request<Project>(`/api/projects/${id}`),
  createProject: (data: { title: string; description?: string }) =>
    request<Project>('/api/projects', json('POST', data)),
  saveProject: (id: string, data: { title: string; description?: string; cards: Card[] }) =>
    request<Project>(`/api/projects/${id}`, json('PUT', data)),
  deleteProject: (id: string) => request<void>(`/api/projects/${id}`, { method: 'DELETE' }),
  sessions: (id: string, limit = 10) => request<Session[]>(`/api/projects/${id}/sessions?limit=${limit}`),
  submitSession: (id: string, data: SessionSubmission) =>
    request<{ session: Session; summary: ProjectSummary }>(`/api/projects/${id}/sessions`, json('POST', data)),
  importJson: (data: unknown) => request<Project>('/api/projects/import', json('POST', data)),
  importCsv: (text: string, title?: string) =>
    request<Project>('/api/projects/import', json('POST', { format: 'csv', text, title })),
  exportUrl: (id: string) => `/api/projects/${id}/export`,
  uploadImage: async (projectId: string, file: File) => {
    const fd = new FormData();
    fd.append('image', file);
    return request<{ url: string }>(`/api/projects/${projectId}/images`, { method: 'POST', body: fd });
  },
  profile: () => request<ProfileResponse>('/api/profile'),
  getSettings: () => request<Settings>('/api/profile/settings'),
  saveSettings: (patch: Partial<Settings>) => request<Settings>('/api/profile/settings', json('PUT', patch)),
};

/** Import a File picked by the user: JSON export or CSV/TSV. */
export async function importFile(file: File): Promise<Project> {
  const text = await file.text();
  const trimmed = text.trimStart();
  if (trimmed.startsWith('{')) {
    return api.importJson(JSON.parse(text));
  }
  const title = file.name.replace(/\.(csv|tsv|txt)$/i, '');
  return api.importCsv(text, title);
}
