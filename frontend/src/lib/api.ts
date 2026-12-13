/** The one request function: JSON in and out, field errors from 422s, and network failures. */

export const UNREACHABLE = "Couldn't reach Accountable. Check it's still running, then try again.";
const SOMETHING_WRONG = 'Something went wrong in Accountable. Try again.';

export type FieldErrors = Record<string, string>;

export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: FieldErrors;

  constructor(message: string, status: number, fieldErrors: FieldErrors = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }

  /** True when the server couldn't be reached at all. */
  get unreachable() {
    return this.status === 0;
  }
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

export type Params = Record<string, string | number | null | undefined>;

export function withParams(path: string, params?: Params) {
  if (!params) return path;
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export async function request<T>(method: Method, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(UNREACHABLE, 0);
  }
  if (response.status === 204) return undefined as T;

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await response.json().catch(() => null) : null;
  if (response.ok) return data as T;

  if (response.status === 422 && data?.errors) {
    const errors = data.errors as FieldErrors;
    throw new ApiError(Object.values(errors)[0] ?? SOMETHING_WRONG, 422, errors);
  }
  // The dev server's proxy answers with a bare 5xx when the backend isn't running.
  if (!isJson && response.status >= 500) throw new ApiError(UNREACHABLE, 0);
  throw new ApiError(typeof data?.detail === 'string' ? data.detail : SOMETHING_WRONG, response.status);
}

export const api = {
  get: <T>(path: string, params?: Params, signal?: AbortSignal) => request<T>('GET', withParams(path, params), undefined, signal),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: (path: string) => request<void>('DELETE', path),
};

/** The message to show for a failed request. */
export function messageFor(error: unknown) {
  return error instanceof ApiError ? error.message : SOMETHING_WRONG;
}

/** A page of one of the three tables, as the API returns it. */
export type Page<T, TCounts = undefined> = {
  items: T[];
  total: number;
  page: number;
  page_size: number;
} & (TCounts extends undefined ? object : { counts: TCounts });

declare module '@tanstack/react-query' {
  interface Register {
    defaultError: Error;
    mutationMeta: {
      /** A record this change deleted, as [collection, id]: its own queries aren't refetched. */
      deleted?: readonly [string, number];
      /** Set false when the change refreshes the screen itself, as the pipeline's move does. */
      refresh?: boolean;
    };
  }
}
