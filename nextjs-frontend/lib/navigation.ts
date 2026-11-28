export const LOGIN_PATH = '/public/login';
export const DEFAULT_AUTH_REDIRECT = '/app/data';

export function safeNextPath(value: string | null | undefined) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return DEFAULT_AUTH_REDIRECT;
  }
  if (value !== '/app' && !value.startsWith('/app/')) {
    return DEFAULT_AUTH_REDIRECT;
  }
  return value;
}

export function getNextPathFromLocation() {
  if (typeof window === 'undefined') return DEFAULT_AUTH_REDIRECT;
  return safeNextPath(new URLSearchParams(window.location.search).get('next'));
}
