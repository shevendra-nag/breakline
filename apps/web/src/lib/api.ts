const BASE = '/api/v1';

interface ApiErrorResponse {
  error?: { code?: string; message?: string };
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Breakline-Client', 'web');
  if (options.body) headers.set('Content-Type', 'application/json');

  const response = await fetch(`${BASE}${path}`, {
    ...options,
    credentials: 'same-origin',
    headers,
  });

  if (response.status === 204) return null as T;
  const content = await response.json().catch(() => ({})) as ApiErrorResponse;
  if (!response.ok) {
    throw new Error(content.error?.message || `Request failed (${response.status})`);
  }
  return content as T;
}

export function send<T>(path: string, method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', data?: unknown) {
  return api<T>(path, { method, body: data === undefined ? undefined : JSON.stringify(data) });
}
