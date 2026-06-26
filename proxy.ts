import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';

// Any path here requires a valid login.
const PROTECTED_PATHS = ['/dashboard', '/events', '/attendance', '/classes', '/students'];

// Any path here additionally requires role === 'admin'.
const ADMIN_ONLY_PATHS = ['/events'];

export function proxy(request: any) {
  const token = request.cookies.get('token')?.value;
  const path = request.nextUrl.pathname;

  const isProtected = PROTECTED_PATHS.some((p) => path.startsWith(p));

  if (isProtected) {
    if (!token) {
      return NextResponse.redirect(new URL('/', request.url));
    }

    try {
      const user: any = jwt.verify(
        token,
        process.env.JWT_SECRET as string
      );

      const isAdminOnly = ADMIN_ONLY_PATHS.some((p) => path.startsWith(p));
      if (isAdminOnly && user.role !== 'admin') {
        return NextResponse.redirect(new URL('/dashboard', request.url));
      }

    } catch {
      return NextResponse.redirect(new URL('/', request.url));
    }
  }

  return NextResponse.next();
}
