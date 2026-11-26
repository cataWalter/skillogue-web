const FALLBACK_PATH = '/dashboard';
const AUTH_PATHS = ['/login', '/signup', '/forgot-password'];

export function getSafeRedirectPath(value: string | null): string {
  if (!value?.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return FALLBACK_PATH;
  }

  try {
    const destination = new URL(value, 'https://skillogue.invalid');
    if (destination.origin !== 'https://skillogue.invalid' || AUTH_PATHS.some(
      (path) => destination.pathname === path || destination.pathname.startsWith(`${path}/`)
    )) {
      return FALLBACK_PATH;
    }

    return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return FALLBACK_PATH;
  }
}