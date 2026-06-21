import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { cookies } from 'next/headers';
import jwt from 'jsonwebtoken';

// ✅ UPDATE
export async function PUT(req: Request, { params }: any) {
  const cookieStore = await cookies();
  const token = cookieStore.get('token')?.value;

  if (!token) return NextResponse.json({ success: false });

  try {
    const user: any = jwt.verify(token, process.env.JWT_SECRET as string);

    if (user.role !== 'admin') {
      return NextResponse.json({ success: false });
    }

    const { event_name, event_description, event_date } = await req.json();

    await pool.query(
      'UPDATE events SET event_name=?, event_description=?, event_date=? WHERE event_id=?',
      [event_name, event_description, event_date, params.id]
    );

    return NextResponse.json({ success: true });

  } catch {
    return NextResponse.json({ success: false });
  }
}

// ✅ DELETE
export async function DELETE(req: Request, { params }: any) {
  const cookieStore = await cookies();
  const token = cookieStore.get('token')?.value;

  if (!token) return NextResponse.json({ success: false });

  try {
    const user: any = jwt.verify(token, process.env.JWT_SECRET as string);

    if (user.role !== 'admin') {
      return NextResponse.json({ success: false });
    }

    await pool.query(
      'DELETE FROM events WHERE event_id=?',
      [params.id]
    );

    return NextResponse.json({ success: true });

  } catch {
    return NextResponse.json({ success: false });
  }
}