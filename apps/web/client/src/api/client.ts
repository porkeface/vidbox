const API_BASE = '/api';

export async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const defaultHeaders: Record<string, string> = {};
  if (options?.body) {
    defaultHeaders['Content-Type'] = 'application/json';
  }

  const resp = await fetch(`${API_BASE}${path}`, {
    headers: { ...defaultHeaders, ...(options?.headers as Record<string, string>) },
    ...options,
  });

  if (!resp.ok) {
    const error = await resp.json().catch(() => ({ error: resp.statusText }));
    throw new Error(error.error || `HTTP ${resp.status}`);
  }

  return resp.json();
}
