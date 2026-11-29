import { NextResponse, type NextRequest } from 'next/server';

const PROTECTED_PREFIXES = ['/app'];
const CANONICAL_HOST = 'sawmoto.vercel.app';
const LEGACY_HOST = 'sa-wmoto.vercel.app';

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const host = (request.headers.get('host') || '').toLowerCase();

  if (host === LEGACY_HOST) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.protocol = 'https:';
    redirectUrl.host = CANONICAL_HOST;
    return NextResponse.redirect(redirectUrl, 308);
  }

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (!isProtected || request.cookies.has('sawmoto_admin')) {
    return NextResponse.next();
  }

  const loginUrl = new URL('/public/login', request.url);
  loginUrl.searchParams.set('next', `${pathname}${search}`);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ['/((?!api|_next|.*\\..*).*)'],
};
