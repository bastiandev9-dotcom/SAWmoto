const REQUEST_KEY = 'sawmoto:reset-request';
const TOKEN_KEY = 'sawmoto:reset-token';
const TTL_MS = 24 * 60 * 60 * 1000;

export interface StoredResetRequest {
  requestToken: string;
  username: string;
  expiresAt: number;
}

export interface StoredResetToken {
  token: string;
  username?: string;
  expiresAt: number;
}

function read<T extends { expiresAt: number }>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as T;
    if (typeof parsed.expiresAt !== 'number' || parsed.expiresAt <= Date.now()) {
      localStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    localStorage.removeItem(key);
    return null;
  }
}

export function saveResetRequest(requestToken: string, username: string) {
  if (typeof window === 'undefined') return;
  const expiresAt = Date.now() + TTL_MS;
  localStorage.setItem(REQUEST_KEY, JSON.stringify({ requestToken, username, expiresAt }));
}

export function loadResetRequest() {
  return read<StoredResetRequest>(REQUEST_KEY);
}

export function clearResetRequest() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(REQUEST_KEY);
}

export function saveResetToken(token: string, expiresAt: string, username?: string) {
  if (typeof window === 'undefined') return;
  const parsed = new Date(expiresAt).getTime();
  const expires = Number.isFinite(parsed) ? parsed : Date.now() + TTL_MS;
  localStorage.setItem(TOKEN_KEY, JSON.stringify({ token, username, expiresAt: expires }));
}

export function loadResetToken() {
  return read<StoredResetToken>(TOKEN_KEY);
}

export function clearResetToken() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(TOKEN_KEY);
}
