import { NextResponse } from 'next/server';
import pool from '@/lib/db';

const validSchedules = ['10AM', '2PM', '4PM'];

export async function GET(req: Request) {
  const schedule = String(new URL(req.url).searchParams.get('schedule') || '10AM');
  const selectedSchedule = validSchedules.includes(schedule) ? schedule : '10AM';

  const [rows]: any = await pool.query(
    `SELECT
      s.student_id,
      s.nickname,
      s.full_name,
      a.attendance_id,
      a.time_in,
      a.time_out,
      CASE WHEN a.time_in IS NOT NULL THEN 'Present' ELSE 'Not Yet' END AS status
    FROM students s
    LEFT JOIN attendance a
      ON a.student_id = s.student_id
      AND a.schedule = ?
      AND a.attendance_date = CURDATE()
    ORDER BY
      CASE WHEN s.nickname IS NULL OR s.nickname = '' THEN s.full_name ELSE s.nickname END ASC`,
    [selectedSchedule]
  );

  return NextResponse.json({ schedule: selectedSchedule, rows });
}

export async function POST(req: Request) {
  const { student_id, schedule, action } = await req.json();
  const selectedSchedule = validSchedules.includes(schedule) ? schedule : '10AM';

  if (action === 'IN') {
    await pool.query(
      `INSERT INTO attendance
        (student_id, schedule, attendance_date, time_in)
       VALUES (?, ?, CURDATE(), NOW())
       ON DUPLICATE KEY UPDATE time_in = NOW(), time_out = NULL`,
      [student_id, selectedSchedule]
    );
  }

  if (action === 'CANCEL') {
    await pool.query(
      `DELETE FROM attendance
       WHERE student_id = ? AND schedule = ? AND attendance_date = CURDATE()`,
      [student_id, selectedSchedule]
    );
  }

  return NextResponse.json({ success: true });
}
