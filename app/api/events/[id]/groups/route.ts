import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const [groups]: any = await pool.query(
    `SELECT * FROM event_groups WHERE event_id = ?`,
    [id]
  );

  return NextResponse.json(groups);
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { group_name } = await req.json();

  await pool.query(
    `INSERT INTO event_groups (event_id, group_name)
     VALUES (?, ?)`,
    [id, group_name]
  );

  return NextResponse.json({ success: true });
}

export async function PUT(req: Request) {
  const { group_id, group_name } = await req.json();

  await pool.query(
    `UPDATE event_groups SET group_name = ? WHERE group_id = ?`,
    [group_name, group_id]
  );

  return NextResponse.json({ success: true });
}

export async function DELETE(req: Request) {
  const { group_id } = await req.json();

  await pool.query(
    `DELETE FROM event_groups WHERE group_id = ?`,
    [group_id]
  );

  await pool.query(
    `DELETE FROM event_group_members WHERE group_id = ?`,
    [group_id]
  );

  return NextResponse.json({ success: true });
}
