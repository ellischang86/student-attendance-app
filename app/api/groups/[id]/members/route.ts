import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { requireAdmin, requireAuth } from '@/lib/auth';

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await params;

  const [members]: any = await pool.query(
    `
    SELECT s.student_id, s.full_name, s.nickname
    FROM event_group_members egm
    JOIN students s ON egm.student_id = s.student_id
    WHERE egm.group_id = ?
    ORDER BY COALESCE(NULLIF(s.nickname, ''), s.full_name) ASC
    `,
    [id]
  );

  return NextResponse.json(members);
}

// Add (or move) a student into this group for the group's event.
//
// event_group_members has PRIMARY KEY (student_id, event_id) - a student can
// only be in one group per event. So adding a student who already belongs to
// a *different* group in this event must move them, not silently no-op.
export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { group_id, student_id } = await req.json();

  if (!group_id || !student_id) {
    return NextResponse.json(
      { success: false, message: 'group_id and student_id are required.' },
      { status: 400 }
    );
  }

  const [groups]: any = await pool.query(
    `SELECT event_id FROM event_groups WHERE group_id = ?`,
    [group_id]
  );

  if (groups.length === 0) {
    return NextResponse.json({ success: false, message: 'Group not found.' }, { status: 404 });
  }

  const event_id = groups[0].event_id;

  await pool.query(
    `
    INSERT INTO event_group_members (event_id, student_id, group_id)
    VALUES (?, ?, ?)
    ON DUPLICATE KEY UPDATE group_id = VALUES(group_id)
    `,
    [event_id, student_id, group_id]
  );

  return NextResponse.json({ success: true });
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { group_id, student_id } = await req.json();

  if (!group_id || !student_id) {
    return NextResponse.json(
      { success: false, message: 'group_id and student_id are required.' },
      { status: 400 }
    );
  }

  const [groups]: any = await pool.query(
    `SELECT event_id FROM event_groups WHERE group_id = ?`,
    [group_id]
  );

  if (groups.length === 0) {
    return NextResponse.json({ success: false, message: 'Group not found.' }, { status: 404 });
  }

  const event_id = groups[0].event_id;

  await pool.query(
    `DELETE FROM event_group_members WHERE student_id = ? AND event_id = ? AND group_id = ?`,
    [student_id, event_id, group_id]
  );

  return NextResponse.json({ success: true });
}
