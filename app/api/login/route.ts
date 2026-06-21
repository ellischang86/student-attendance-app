import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';

export async function POST(req: Request) {
  const { username, password } = await req.json();

  const [rows]: any = await pool.query(
    'SELECT * FROM users WHERE username=? AND is_active=1',
    [username]
  );

  if (rows.length === 0) {
    return NextResponse.json({ success: false, message: 'User not found' });
  }

  const user = rows[0];

  const match = await bcrypt.compare(password, user.password_hash);

  if (!match) {
    return NextResponse.json({ success: false, message: 'Wrong password' });
  }

  const token = jwt.sign(
    { id: user.user_id, role: user.role },
    process.env.JWT_SECRET as string,
    { expiresIn: '7d' }
  );

  const cookieStore = await cookies();

  cookieStore.set('token', token, {
    httpOnly: true,
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });

  return NextResponse.json({ success: true });
}