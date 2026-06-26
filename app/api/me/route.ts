import { cookies } from 'next/headers';
import jwt from 'jsonwebtoken';
import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get('token')?.value;

  if (!token) return NextResponse.json({ user: null });

  try {
    const decoded: any = jwt.verify(token, process.env.JWT_SECRET as string);

    // The JWT itself only carries { id, role }. We look up full_name fresh
    // on each request so it can't go stale relative to the users table.
    const [rows]: any = await pool.query(
      'SELECT full_name FROM users WHERE user_id = ?',
      [decoded.id]
    );

    return NextResponse.json({
      user: {
        ...decoded,
        full_name: rows[0]?.full_name ?? null,
      },
    });
  } catch {
    return NextResponse.json({ user: null });
  }
}
