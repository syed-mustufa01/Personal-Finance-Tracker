const BASE = import.meta.env.VITE_API_URL || '/api/v1';

interface FieldIssue {
  path: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: FieldIssue[] = [],
  ) {
    super(message);
  }
}

/** Values that are undefined or empty are left out of the address. */
export type Query = Record<string, string | number | undefined | null>;
export function toQuery(query: Query = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const text = params.toString();
  return text && `?${text}`;
}

type Transport = (path: string, init: RequestInit) => Promise<Response>;
let transport: Transport = (path, init) => fetch(BASE + path, { ...init, credentials: 'include' });
/** Lets the offline preview answer requests without a server. */
export const setTransport = (next: Transport) => {
  transport = next;
};

let onSessionEnd = () => {};
export const setSessionEndHandler = (handler: () => void) => {
  onSessionEnd = handler;
};

/** Many requests can find the access token expired at once. They share one refresh. */
let refreshing: Promise<boolean> | null = null;
function refresh() {
  refreshing ??= transport('/auth/refresh', { method: 'POST', headers: { 'X-Requested-With': 'mizan' } })
    .then((res) => res.ok)
    .catch(() => false)
    .finally(() => (refreshing = null));
  return refreshing;
}

async function toError(res: Response) {
  const body = await res.json().catch(() => null);
  const { code = 'UNKNOWN', message, details } = body?.error ?? {};
  const fallback = res.status >= 500 ? 'The server cannot be reached right now. Please try again.' : 'Something went wrong. Please try again.';
  return new ApiError(res.status, code, message ?? fallback, details);
}

async function send(method: string, path: string, body?: unknown, mayRefresh = true): Promise<Response> {
  const isForm = body instanceof FormData;
  const headers: Record<string, string> = { 'X-Requested-With': 'mizan' };
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  let res: Response;
  try {
    res = await transport(path, { method, headers, body: isForm ? body : body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'NETWORK', 'You seem to be offline. Check your connection and try again.');
  }
  if (res.status === 401 && mayRefresh && !path.startsWith('/auth/login')) {
    if (await refresh()) return send(method, path, body, false);
    onSessionEnd();
  }
  if (!res.ok) throw await toError(res);
  return res;
}

const json = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
  const res = await send(method, path, body);
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
};

export const api = {
  get: <T>(path: string, query?: Query) => json<T>('GET', path + toQuery(query)),
  post: <T = void>(path: string, body?: unknown) => json<T>('POST', path, body),
  put: <T = void>(path: string, body?: unknown) => json<T>('PUT', path, body),
  patch: <T = void>(path: string, body?: unknown) => json<T>('PATCH', path, body),
  delete: <T = void>(path: string, body?: unknown) => json<T>('DELETE', path, body),
  /** Fetches a file and hands it to the browser to save. */
  async download(path: string, query: Query, filename: string) {
    const res = await send('GET', path + toQuery(query));
    const url = URL.createObjectURL(await res.blob());
    const link = Object.assign(document.createElement('a'), { href: url, download: filename });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  },
};

/** An address the browser can load by itself, such as a picture. */
export const assetUrl = (path: string | null) => (path?.startsWith('/api/v1') ? BASE + path.slice('/api/v1'.length) : path);
