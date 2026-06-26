import pool from '@/lib/db';
import { NextResponse } from 'next/server';
import { requireAdmin, requireAuth } from '@/lib/auth';

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const [rows]: any = await pool.query(`
    SELECT
      e.*,
      COUNT(eg.group_id) AS group_count
    FROM events e
    LEFT JOIN event_groups eg ON eg.event_id = e.event_id
    GROUP BY e.event_id
    ORDER BY e.event_date DESC
  `);

  return NextResponse.json(rows);
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { event_name, event_description, event_date } = await req.json();

  if (!event_name || !event_date) {
    return NextResponse.json(
      { success: false, message: 'Event name and date are required.' },
      { status: 400 }
    );
  }

  const [result]: any = await pool.query(
    'INSERT INTO events (event_name, event_description, event_date) VALUES (?, ?, ?)',
    [event_name, event_description ?? null, event_date]
  );

  return NextResponse.json({ success: true, event_id: result.insertId });
}
