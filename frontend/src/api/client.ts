import { getStoredToken } from "../auth/tokenStorage";
import type { Page, Row, User } from "../types";

export class ApiError extends Error {
  constructor(public status: number, public code: string, public field?: string | null) {
    super(code);
  }
}

const unauthorized = new Set<() => void>();
export function subscribeUnauthorized(listener: () => void) {
  unauthorized.add(listener);
  return () => { unauthorized.delete(listener); };
}

export async function api<T = unknown>(path: string, options: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? "GET",
      headers,
      signal: options.signal,
      body: options.body === undefined ? undefined : JSON.stringify(options.body)
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiError(0, "network");
  }

  const text = await response.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* JSON olmayan hata gövdesi */ }
  if (!response.ok) {
    if (response.status === 401 && token && token === getStoredToken()) unauthorized.forEach((listener) => listener());
    const code = data?.code ?? (response.status === 403 ? "forbidden" : response.status === 429 ? "too_many_requests" : "server_error");
    throw new ApiError(response.status, code, data?.field);
  }
  return data as T;
}

export function query(params: Record<string, string | number | boolean | null | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params))
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  const text = search.toString();
  return text ? `?${text}` : "";
}

export const list = (path: string, params: Parameters<typeof query>[0] = {}, signal?: AbortSignal) =>
  api<Page>(`${path}${query(params)}`, { signal });

export const options = async (path: string, label: (row: Row) => string) =>
  (await list(path, { page_size: 200 })).items.map((row) => ({ value: String(row.id), label: label(row) }));

export const authApi = {
  me: () => api<User>("/auth/me"),
  login: (email: string, password: string) =>
    api<{ access_token: string; user: User }>("/auth/login", { method: "POST", body: { email, password } })
};
