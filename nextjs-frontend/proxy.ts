import { NextResponse, type NextRequest } from 'next/server';

const PROTECTED_PREFIXES = ['/app'];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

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
