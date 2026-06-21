import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const [members]: any = await pool.query(`
    SELECT s.student_id, s.full_name, s.nickname
    FROM event_group_members egm
    JOIN students s ON egm.student_id = s.student_id
    WHERE egm.group_id = ?
    ORDER BY s.nickname ASC
  `, [id]);

  return NextResponse.json(members);
}

export async function POST(req: Request) {
  const { group_id, student_id } = await req.json();

  // Get event_id from the group
  const [groups]: any = await pool.query(`
    SELECT event_id FROM event_groups WHERE group_id = ?
  `, [group_id]);

  if (groups.length === 0) {
    return NextResponse.json({ error: 'Group not found' }, { status: 404 });
  }

  const event_id = groups[0].event_id;

  // prevent duplicate
  await pool.query(`
    INSERT IGNORE INTO event_group_members (event_id, student_id, group_id)
    VALUES (?, ?, ?)
  `, [event_id, student_id, group_id]);

  return NextResponse.json({ success: true });
}

export async function DELETE(req: Request) {
  const { group_id, student_id } = await req.json();

  // Get event_id from the group
  const [groups]: any = await pool.query(`
    SELECT event_id FROM event_groups WHERE group_id = ?
  `, [group_id]);

  if (groups.length === 0) {
    return NextResponse.json({ error: 'Group not found' }, { status: 404 });
  }

  const event_id = groups[0].event_id;

  await pool.query(`
    DELETE FROM event_group_members
    WHERE student_id = ? AND event_id = ? AND group_id = ?
  `, [student_id, event_id, group_id]);

  return NextResponse.json({ success: true });
}