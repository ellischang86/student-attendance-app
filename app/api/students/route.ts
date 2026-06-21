import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET() {
  const [rows]: any = await pool.query(`
    SELECT student_id, full_name, nickname, birthdate, address, active_nlk
    FROM students
    ORDER BY nickname ASC
  `);

  return NextResponse.json(rows);
}

export async function POST(req: Request) {
  const { full_name, nickname, birthdate, address, active_nlk } = await req.json();

  await pool.query(
    `INSERT INTO students (full_name, nickname, birthdate, address, active_nlk)
     VALUES (?, ?, ?, ?, ?)`,
    [full_name, nickname, birthdate, address, active_nlk]
  );

  return NextResponse.json({ success: true });
}

export async function PUT(req: Request) {
  const { student_id, full_name, nickname, birthdate, address, active_nlk } = await req.json();

  await pool.query(
    `UPDATE students
     SET full_name = ?, nickname = ?, birthdate = ?, address = ?, active_nlk = ?
     WHERE student_id = ?`,
    [full_name, nickname, birthdate, address, active_nlk, student_id]
  );

  return NextResponse.json({ success: true });
}

export async function DELETE(req: Request) {
  const { student_id } = await req.json();

  await pool.query(`
    DELETE FROM students WHERE student_id = ?
  `, [student_id]);

  return NextResponse.json({ success: true });
}