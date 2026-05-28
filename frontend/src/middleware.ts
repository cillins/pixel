import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// 已登录用户访问这些路由时，重定向到首页
const AUTH_ROUTES = ['/login', '/register', '/forgot-password', '/reset-password'];

/**
 * 检查路径是否为认证路由（登录/注册等）
 */
function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTES.some((route) => pathname === route || pathname.startsWith(route + '/'));
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // /projects 重定向到首页
  if (pathname === '/projects') {
    const acceptHeader = request.headers.get('accept') || '';
    if (acceptHeader.includes('text/html')) {
      return NextResponse.redirect(new URL('/', request.url));
    }
    return NextResponse.next();
  }

  // 已登录用户访问认证路由（登录/注册等）时，重定向到首页
  if (isAuthRoute(pathname)) {
    // 通过 __pixel_session cookie 判断是否有活跃会话（非 HttpOnly，middleware 可读）
    const sessionFlag = request.cookies.get('__pixel_session');
    if (sessionFlag?.value === 'active') {
      return NextResponse.redirect(new URL('/', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/login',
    '/register',
    '/forgot-password',
    '/reset-password',
    '/projects',
  ],
};
