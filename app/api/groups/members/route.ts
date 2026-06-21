import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function POST(req: Request) {
  const { group_id, student_id } = await req.json();

  await pool.query(
    `INSERT INTO event_group_members (group_id, student_id)
     VALUES (?, ?)`,
    [group_id, student_id]
  );

  return NextResponse.json({ success: true });
}

export async function DELETE(req: Request) {
  const { group_id, student_id } = await req.json();

  await pool.query(
    `DELETE FROM event_group_members
     WHERE group_id = ? AND student_id = ?`,
    [group_id, student_id]
  );

  return NextResponse.json({ success: true });
}