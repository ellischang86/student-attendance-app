import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET() {
  const [rows]: any = await pool.query(`
    SELECT class_id, class_name, description
    FROM classes
    ORDER BY class_name ASC
  `);

  return NextResponse.json(rows);
}

export async function POST(req: Request) {
  const { class_name, description } = await req.json();

  await pool.query(
    `INSERT INTO classes (class_name, description)
     VALUES (?, ?)`,
    [class_name, description]
  );

  return NextResponse.json({ success: true });
}

export async function PUT(req: Request) {
  const { class_id, class_name, description } = await req.json();

  await pool.query(
    `UPDATE classes
     SET class_name = ?, description = ?
     WHERE class_id = ?`,
    [class_name, description, class_id]
  );

  return NextResponse.json({ success: true });
}

export async function DELETE(req: Request) {
  const { class_id } = await req.json();

  await pool.query(
    `DELETE FROM classes WHERE class_id = ?`,
    [class_id]
  );

  return NextResponse.json({ success: true });
}
