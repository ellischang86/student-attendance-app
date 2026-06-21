import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';

export function proxy(request: any) {
  const token = request.cookies.get('token')?.value;
  const path = request.nextUrl.pathname;

  if (path.startsWith('/dashboard') || path.startsWith('/events')) {
    if (!token) {
      return NextResponse.redirect(new URL('/', request.url));
    }

    try {
      const user: any = jwt.verify(
        token,
        process.env.JWT_SECRET as string
      );

      if (path.startsWith('/events') && user.role !== 'admin') {
        return NextResponse.redirect(new URL('/dashboard', request.url));
      }

    } catch {
      return NextResponse.redirect(new URL('/', request.url));
    }
  }

  return NextResponse.next();
}