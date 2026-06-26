import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

type Params = { params: Promise<{ id: string }> };

// ---------------------------------------------------------------------------
// GET /api/events/[id]/attendance
//
// Returns the roster of students who belong to a group for this event,
// along with each student's check-in status for *today*. If the event has
// no groups at all yet, hasGroups is false and students is empty - the page
// uses this to gate access per the "only when a group exists" rule.
// ---------------------------------------------------------------------------
export async function GET(_req: Request, { params }: Params) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await params;

  const [eventRows]: any = await pool.query(
    'SELECT event_date FROM events WHERE event_id = ?',
    [id]
  );

  if (eventRows.length === 0) {
    return NextResponse.json({ success: false, message: 'Event not found.' }, { status: 404 });
  }

  const eventDate = eventRows[0].event_date;

  const [groupRows]: any = await pool.query(
    `SELECT group_id FROM event_groups WHERE event_id = ?`,
    [id]
  );

  if (groupRows.length === 0) {
    return NextResponse.json({ success: true, hasGroups: false, students: [] });
  }

  const [rows]: any = await pool.query(
    `
    SELECT
      s.student_id,
      s.full_name,
      s.nickname,
      eg.group_id,
      eg.group_name,
      ea.event_attendance_id,
      ea.time_in,
      ea.time_out
    FROM event_group_members egm
    JOIN students s ON s.student_id = egm.student_id
    JOIN event_groups eg ON eg.group_id = egm.group_id
    LEFT JOIN event_attendance ea
      ON ea.student_id = s.student_id
      AND ea.event_id = egm.event_id
      AND ea.attendance_date = ?
    WHERE egm.event_id = ?
    ORDER BY COALESCE(NULLIF(TRIM(s.full_name), ''), TRIM(COALESCE(s.nickname, '')), '') ASC
    `,
    [eventDate, id]
  );

  const students = rows.map((row: any) => {
    const status = row.time_in ? 'IN' : 'NOT_YET';

    return {
      student_id: row.student_id,
      full_name: row.full_name,
      nickname: row.nickname,
      group_id: row.group_id,
      group_name: row.group_name,
      status,
      time_in: row.time_in,
      time_out: row.time_out,
    };
  });

  return NextResponse.json({ success: true, hasGroups: true, students });
}

// ---------------------------------------------------------------------------
// POST /api/events/[id]/attendance
// body: { student_id, action: 'IN' | 'OUT' | 'CANCEL' }
// ---------------------------------------------------------------------------
export async function POST(req: Request, { params }: Params) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await params;
  const { student_id, action } = await req.json();

  if (!student_id) {
    return NextResponse.json(
      { success: false, message: 'student_id is required.' },
      { status: 400 }
    );
  }

  if (!['IN', 'OUT', 'CANCEL'].includes(action)) {
    return NextResponse.json({ success: false, message: 'Invalid action.' }, { status: 400 });
  }

  const [existingRows]: any = await pool.query(
    `SELECT event_attendance_id, time_in, time_out FROM event_attendance
     WHERE student_id = ? AND event_id = ? AND attendance_date = CURDATE()`,
    [student_id, id]
  );
  const existing = existingRows[0];

  try {
    if (action === 'IN') {
      if (existing) {
        await pool.query(
          `UPDATE event_attendance SET time_in = NOW(), time_out = NULL WHERE event_attendance_id = ?`,
          [existing.event_attendance_id]
        );
      } else {
        await pool.query(
          `INSERT INTO event_attendance (event_id, student_id, attendance_date, time_in)
           VALUES (?, ?, CURDATE(), NOW())`,
          [id, student_id]
        );
      }
    } else if (action === 'OUT') {
      if (!existing || !existing.time_in) {
        return NextResponse.json(
          { success: false, message: 'Student has not checked in yet.' },
          { status: 400 }
        );
      }
      await pool.query(
        `UPDATE event_attendance SET time_out = NOW() WHERE event_attendance_id = ?`,
        [existing.event_attendance_id]
      );
    } else if (action === 'CANCEL') {
      if (existing) {
        await pool.query(`DELETE FROM event_attendance WHERE event_attendance_id = ?`, [
          existing.event_attendance_id,
        ]);
      }
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Event attendance update failed:', err);
    return NextResponse.json(
      { success: false, message: 'Could not update attendance.' },
      { status: 500 }
    );
  }
}
