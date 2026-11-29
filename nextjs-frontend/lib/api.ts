const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';
const TIMEOUT_MS = 15000;

export type Role = 'admin' | 'user' | 'viewer';

export interface AuthUser {
  id: string;
  username: string;
  role: Role;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthSession {
  user: AuthUser;
  csrfToken: string;
}

export interface Motor {
  id: string;
  kode: string;
  nama: string;
  tipe: string;
  harga: number;
  tangki: number;
  cc: number;
  scope: 'shared' | 'private';
  canEdit: boolean;
}

export interface MotorInput {
  kode: string;
  nama: string;
  tipe: string;
  harga: number;
  tangki: number;
  cc: number;
  isShared?: boolean;
}

export interface Kriteria { id: string; label: string; key: string; type: string; bobot: number; }
export interface RankedMotor extends Motor { vi: number; rank: number; reason?: string; [key: string]: string | number | boolean | undefined; }

function getCsrfToken() {
  if (typeof document === 'undefined') return '';
  const cookie = document.cookie.split('; ').find((item) => item.startsWith('sawmoto_csrf='));
  return cookie ? decodeURIComponent(cookie.split('=').slice(1).join('=')) : '';
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  const method = (init?.method || 'GET').toUpperCase();
  const headers = new Headers(init?.headers);

  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const csrfExempt = ['/auth/login', '/auth/register', '/auth/setup-admin', '/auth/forgot-password', '/auth/reset-password'].includes(path);
  if (!['GET', 'HEAD'].includes(method) && !csrfExempt) {
    const csrfToken = getCsrfToken();
    if (csrfToken) headers.set('x-csrf-token', csrfToken);
  }

  try {
    const res = await fetch(`${API}${path}`, {
      ...init,
      headers,
      credentials: 'include',
      signal: ctrl.signal,
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({} as { message?: string }));
      if (res.status === 401 && typeof window !== 'undefined') {
        window.dispatchEvent(new Event('sawmoto:unauthorized'));
      }
      throw new Error(body.message || `Gagal (${res.status})`);
    }
    return res.json() as Promise<T>;
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw new Error('Request timeout — server tidak merespons');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export const login = (username: string, password: string) =>
  req<AuthSession>('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });

export const register = (username: string, password: string) =>
  req<AuthSession>('/auth/register', { method: 'POST', body: JSON.stringify({ username, password }) });

export const setupAdmin = (username: string, password: string) =>
  req<AuthSession>('/auth/setup-admin', { method: 'POST', body: JSON.stringify({ username, password }) });

export interface ForgotPasswordResponse {
  message: string;
  resetToken?: string;
  requestToken?: string;
  expiresAt?: string;
}

export interface PasswordResetRequest {
  id: string;
  userId: string;
  username: string;
  role: Role;
  status: 'pending' | 'resolved';
  requestedAt: string;
  approvedAt?: string | null;
  resolvedAt?: string | null;
}

export interface PasswordResetPollResponse {
  status: 'none' | 'waiting' | 'approved' | 'delivered';
  token?: string;
  expiresAt?: string;
}

export const forgotPassword = (username: string) =>
  req<ForgotPasswordResponse>('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ username }) });

export const resetPassword = (token: string, newPassword: string) =>
  req<{ message: string }>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, newPassword }),
  });

export const getSetupStatus = () => req<{ available: boolean }>('/auth/setup-status');

export const logout = () => req<{ message: string }>('/auth/logout', { method: 'POST' });

export const getMe = () => req<AuthSession>('/auth/me');

export const getPasswordResetRequests = (status: 'pending' | 'resolved' | 'all' = 'pending') =>
  req<PasswordResetRequest[]>(`/users/password-resets?status=${status}`);

export const approvePasswordReset = (userId: string) =>
  req<{ message: string }>(`/users/${encodeURIComponent(userId)}/password-reset-approve`, { method: 'POST' });

export const pollPasswordReset = (requestToken: string) =>
  req<PasswordResetPollResponse>('/auth/password-reset-poll', {
    method: 'POST',
    body: JSON.stringify({ requestToken }),
  });

export const getMotors = (scope: 'all' | 'shared' | 'mine' = 'all') =>
  req<Motor[]>(`/motors?scope=${scope}`);
export const createMotor = (data: MotorInput) => req<Motor>('/motors', { method: 'POST', body: JSON.stringify(data) });
export const updateMotor = (id: string, data: Omit<Partial<MotorInput>, 'isShared'>) =>
  req<Motor>(`/motors/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteMotor = (id: string) => req<{ message: string }>(`/motors/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const calculateSAW = (payload?: { ids?: string[]; bobot?: Record<string, number> }) =>
  req<RankedMotor[]>('/motors/calculate/saw', { method: 'POST', body: JSON.stringify(payload ?? {}) });
export const getKriteria = () => req<Kriteria[]>('/kriteria');
