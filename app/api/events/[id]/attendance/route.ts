import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { cookies } from 'next/headers';
import jwt from 'jsonwebtoken';

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const [rows]: any = await pool.query(
    `SELECT 
      s.student_id,
      s.full_name,
      s.nickname,
      s.birthdate,
      c.class_name,
      a.schedule,
      CASE 
        WHEN a.time_in IS NOT NULL AND a.time_out IS NULL THEN 'IN'
        WHEN a.time_out IS NOT NULL THEN 'OUT'
        ELSE 'NO'
      END AS status
    FROM students s
    LEFT JOIN classes c ON s.class_id = c.class_id
    LEFT JOIN attendance a 
      ON a.student_id = s.student_id 
      AND a.attendance_date = CURDATE()
    WHERE eg.event_id = ?
    ORDER BY 
      CASE 
        WHEN s.nickname IS NULL OR s.nickname = '' THEN s.full_name
        ELSE s.nickname
      END ASC`,
    [id]
  );

  return NextResponse.json(rows);
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const cookieStore = await cookies();
  const token = cookieStore.get('token')?.value;

  if (!token) {
    return NextResponse.json({ success: false });
  }

  try {
    const user: any = jwt.verify(
      token,
      process.env.JWT_SECRET as string
    );

    if (user.role !== 'admin') {
      return NextResponse.json({ success: false });
    }

    const { student_id, action } = await req.json();

    if (action === 'IN') {
      await pool.query(
        `INSERT INTO event_attendance 
        (event_id, student_id, attendance_date, time_in)
        VALUES (?, ?, CURDATE(), NOW())
        ON DUPLICATE KEY UPDATE time_in = NOW()`,
        [id, student_id]
      );
    }

    if (action === 'CANCEL') {
      await pool.query(
        `DELETE FROM event_attendance
        WHERE event_id = ? AND student_id = ?`,
        [id, student_id]
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ success: false, error: err });
  }
}