import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { requireAuth } from '@/lib/auth';

const VALID_SCHEDULES = ['10AM', '4PM'];

// ---------------------------------------------------------------------------
// GET /api/attendance?schedule=10AM&date=2025-01-01&includeInactive=0
//
// Returns every student (active by default) along with their attendance
// status for the requested schedule and date.
// ---------------------------------------------------------------------------
export async function GET(req: Request) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const schedule = searchParams.get('schedule') || '10AM';
  const dateParam = searchParams.get('date');
  const includeInactive = searchParams.get('includeInactive') === '1';

  const attendanceDate = dateParam || new Date().toISOString().slice(0, 10);
  const isValidDate = /^\d{4}-\d{2}-\d{2}$/.test(attendanceDate) && !Number.isNaN(new Date(attendanceDate).getTime());

  if (!isValidDate) {
    return NextResponse.json(
      { success: false, message: 'Invalid date.' },
      { status: 400 }
    );
  }

  if (!VALID_SCHEDULES.includes(schedule)) {
    return NextResponse.json(
      { success: false, message: 'Invalid schedule.' },
      { status: 400 }
    );
  }

  const activeClause = includeInactive ? '' : 'WHERE s.active_nlk = 1';

  const [rows]: any = await pool.query(
    `
    SELECT
      s.student_id,
      s.full_name,
      s.nickname,
      s.birthdate,
      s.active_nlk,
      s.member_type,
      s.class_id,
      c.class_name,
      a.attendance_id,
      a.time_in,
      a.time_out
    FROM students s
    LEFT JOIN classes c ON c.class_id = s.class_id
    LEFT JOIN attendance a
      ON a.student_id = s.student_id
      AND a.schedule = ?
      AND a.attendance_date = ?
    ${activeClause}
    ORDER BY COALESCE(NULLIF(s.nickname, ''), s.full_name) ASC
    `,
    [schedule, attendanceDate]
  );

  const students = rows.map((row: any) => {
    let status: 'NOT_YET' | 'IN' | 'OUT' = 'NOT_YET';
    if (row.time_in && !row.time_out) status = 'IN';
    else if (row.time_in && row.time_out) status = 'OUT';

    return {
      student_id: row.student_id,
      full_name: row.full_name,
      nickname: row.nickname,
      birthdate: row.birthdate,
      active_nlk: !!row.active_nlk,
      member_type: row.member_type || 'yes',
      class_id: row.class_id,
      class_name: row.class_name,
      status,
      time_in: row.time_in,
      time_out: row.time_out,
    };
  });

  return NextResponse.json({ success: true, schedule, students });
}

// ---------------------------------------------------------------------------
// POST /api/attendance
// body: { student_id, schedule, action: 'IN' | 'OUT' | 'CANCEL' }
//
// The `attendance` table has no unique key on (student_id, schedule, date),
// so instead of relying on "ON DUPLICATE KEY UPDATE" we look the row up
// first and decide whether to insert, update, or delete.
// ---------------------------------------------------------------------------
export async function POST(req: Request) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await req.json();
  const { student_id, schedule, date: dateParam, action } = body || {};

  const attendanceDate = dateParam || new Date().toISOString().slice(0, 10);
  const isValidDate = /^\d{4}-\d{2}-\d{2}$/.test(attendanceDate) && !Number.isNaN(new Date(attendanceDate).getTime());

  if (!student_id || !VALID_SCHEDULES.includes(schedule) || !isValidDate) {
    return NextResponse.json(
      { success: false, message: 'Missing or invalid student_id / schedule / date.' },
      { status: 400 }
    );
  }

  if (!['IN', 'OUT', 'CANCEL'].includes(action)) {
    return NextResponse.json(
      { success: false, message: 'Invalid action.' },
      { status: 400 }
    );
  }

  const [existingRows]: any = await pool.query(
    `SELECT attendance_id, time_in, time_out FROM attendance
     WHERE student_id = ? AND schedule = ? AND attendance_date = ?`,
    [student_id, schedule, attendanceDate]
  );
  const existing = existingRows[0];

  try {
    if (action === 'IN') {
      if (existing) {
        await pool.query(
          `UPDATE attendance SET time_in = NOW(), time_out = NULL WHERE attendance_id = ?`,
          [existing.attendance_id]
        );
      } else {
        await pool.query(
          `INSERT INTO attendance (student_id, schedule, attendance_date, time_in)
           VALUES (?, ?, ?, NOW())`,
          [student_id, schedule, attendanceDate]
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
        `UPDATE attendance SET time_out = NOW() WHERE attendance_id = ?`,
        [existing.attendance_id]
      );
    } else if (action === 'CANCEL') {
      if (existing) {
        await pool.query(`DELETE FROM attendance WHERE attendance_id = ?`, [existing.attendance_id]);
      }
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Attendance update failed:', err);
    return NextResponse.json(
      { success: false, message: 'Could not update attendance.' },
      { status: 500 }
    );
  }
}
