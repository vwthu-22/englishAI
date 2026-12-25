// ─── API Client ───────────────────────────────────────────────────────────────
// Centralised fetch wrapper that:
//  - Prefixes all requests with the backend base URL
//  - Attaches the JWT Bearer token from localStorage automatically
//  - Unwraps the ApiResponse<T> envelope  →  returns data directly
//  - Throws a typed ApiError on 4xx / 5xx so callers can handle cleanly

import { config } from './config';

// ─── Types ────────────────────────────────────────────────────────────────────

/** The unified wrapper every Studish endpoint returns */
export interface ApiResponse<T> {
  status: number;
  message: string;
  data: T;
  timestamp: string;
}

/** Paginated list wrapper */
export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly data?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// ─── Token helpers (HttpOnly Cookie mode) ───────────────────────────────────
// Tokens are stored in HttpOnly cookies managed by the backend.
// Keep clearTokens() only to purge any legacy tokens from localStorage.

export function getAccessToken(): string | null {
  return null;
}

export function saveTokens(_accessToken?: string, _refreshToken?: string) {
  // No-op: backend sets HttpOnly cookies
}

export function clearTokens() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
}

/**
 * Refresh access token cookie using POST /api/auth/refresh (with HttpOnly cookie)
 */
export async function refreshAccessToken(): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  try {
    const res = await fetch(`${config.apiBaseUrl}/api/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      clearTokens();
      return false;
    }
    return true;
  } catch {
    // network or parsing failure
  }
  return false;
}

// ─── Core fetch ───────────────────────────────────────────────────────────────

type RequestOptions = Omit<RequestInit, 'body'> & {
  /** Parsed body — will be JSON.stringify-ed */
  body?: unknown;
  /** If true, skip the Authorization header */
  public?: boolean;
};

/**
 * Make an authenticated request to the Studish backend.
 * Unwraps ApiResponse<T>.data and throws ApiError on failure.
 */
export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, public: isPublic, ...init } = options;

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> ?? {}),
  };

  const response = await fetch(`${config.apiBaseUrl}${path}`, {
    ...init,
    credentials: 'include',
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  // Parse the unified ApiResponse envelope
  const json: ApiResponse<T> = await response.json().catch(() => ({
    status: response.status,
    message: response.statusText,
    data: null,
    timestamp: new Date().toISOString(),
  }));

  if (!response.ok) {
    // If 401 on an authenticated call, try refreshing the HttpOnly cookie once
    if (response.status === 401 && !isPublic && !path.includes('/api/auth/')) {
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        const retryRes = await fetch(`${config.apiBaseUrl}${path}`, {
          ...init,
          credentials: 'include',
          headers,
          body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        if (retryRes.ok) {
          const retryJson: ApiResponse<T> = await retryRes.json();
          return retryJson.data;
        }
      }
    }

    // Translate known backend / OpenAI error codes into user-friendly messages
    const rawMessage: string = json.message ?? '';
    let friendlyMessage = rawMessage || 'An unexpected error occurred.';

    if (response.status === 429 || rawMessage.includes('credit_balance_exhausted') || rawMessage.includes('insufficient_quota')) {
      friendlyMessage = 'OpenAI API quota exhausted. Please contact the administrator to refill credits.';
    } else if (response.status === 401) {
      friendlyMessage = 'Session expired or unauthorized. Please log in again.';
    } else if (response.status === 403) {
      friendlyMessage = 'You do not have permission to perform this action.';
    } else if (response.status === 404) {
      friendlyMessage = 'Requested resource not found.';
    } else if (response.status === 400 && rawMessage.toLowerCase().includes('youtube')) {
      friendlyMessage = 'Unable to extract transcript from this YouTube video. It might not have captions or is restricted.';
    } else if (response.status === 400 && rawMessage.toLowerCase().includes('failed to generate')) {
      friendlyMessage = 'AI could not generate questions from this content. Please try another video or text.';
    } else if (response.status >= 500) {
      friendlyMessage = 'Server error. Please try again in a few moments.';
    }

    throw new ApiError(
      json.status ?? response.status,
      friendlyMessage,
      json.data,
    );
  }

  return json.data;
}

// ─── Convenience methods ──────────────────────────────────────────────────────

export const api = {
  get: <T>(path: string, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiFetch<T>(path, { ...opts, method: 'GET' }),

  post: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiFetch<T>(path, { ...opts, method: 'POST', body }),

  put: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiFetch<T>(path, { ...opts, method: 'PUT', body }),

  patch: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiFetch<T>(path, { ...opts, method: 'PATCH', body }),

  delete: <T>(path: string, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiFetch<T>(path, { ...opts, method: 'DELETE' }),
};
