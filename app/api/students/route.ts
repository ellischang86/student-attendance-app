import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { requireAuth } from '@/lib/auth';

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const [rows]: any = await pool.query(`
    SELECT s.student_id, s.full_name, s.nickname, s.birthdate, s.address, s.active_nlk,
           s.member_type, s.class_id, c.class_name
    FROM students s
    LEFT JOIN classes c ON c.class_id = s.class_id
    ORDER BY COALESCE(NULLIF(s.nickname, ''), s.full_name) ASC
  `);

  return NextResponse.json(rows);
}

export async function POST(req: Request) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { full_name, nickname, birthdate, address, active_nlk, class_id, member_type } = await req.json();

  const fullNameValue = full_name?.trim() || null;

  const [result]: any = await pool.query(
    `INSERT INTO students (full_name, nickname, birthdate, address, active_nlk, member_type, class_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      fullNameValue,
      nickname?.trim() || null,
      birthdate || null,
      address || null,
      active_nlk === undefined ? 1 : active_nlk,
      member_type || 'yes',
      class_id || null,
    ]
  );

  return NextResponse.json({ success: true, student_id: result.insertId });
}

// Partial update: only the fields present in the body are changed, so a
// single-cell edit (e.g. just `nickname`) never overwrites the rest of the
// student's record.
export async function PUT(req: Request) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await req.json();
  const { student_id, ...rest } = body;

  if (!student_id) {
    return NextResponse.json(
      { success: false, message: 'student_id is required.' },
      { status: 400 }
    );
  }

  const allowedFields = ['full_name', 'nickname', 'birthdate', 'address', 'active_nlk', 'member_type', 'class_id'];
  const updates = Object.entries(rest).filter(
    ([key, value]) => allowedFields.includes(key) && value !== undefined
  );

  if (updates.length === 0) {
    return NextResponse.json(
      { success: false, message: 'No fields to update.' },
      { status: 400 }
    );
  }

  if ('full_name' in Object.fromEntries(updates)) {
    const newName = (rest.full_name as string)?.trim();
    if (!newName) {
      return NextResponse.json(
        { success: false, message: 'Full name cannot be empty.' },
        { status: 400 }
      );
    }
  }

  const setClause = updates.map(([key]) => `${key} = ?`).join(', ');
  const values = updates.map(([key, value]) =>
    value === '' && key !== 'full_name' && key !== 'nickname' ? null : value
  );

  await pool.query(`UPDATE students SET ${setClause} WHERE student_id = ?`, [
    ...values,
    student_id,
  ]);

  return NextResponse.json({ success: true });
}

export async function DELETE(req: Request) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { student_id } = await req.json();

  await pool.query(`DELETE FROM students WHERE student_id = ?`, [student_id]);

  return NextResponse.json({ success: true });
}
