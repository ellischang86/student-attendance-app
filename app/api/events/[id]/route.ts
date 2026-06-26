import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { requireAdmin, requireAuth } from '@/lib/auth';

type Params = { params: Promise<{ id: string }> };

// GET a single event (used by the event attendance page to show its name)
export async function GET(_req: Request, { params }: Params) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await params;

  const [rows]: any = await pool.query('SELECT * FROM events WHERE event_id = ?', [id]);

  if (rows.length === 0) {
    return NextResponse.json({ success: false, message: 'Event not found.' }, { status: 404 });
  }

  return NextResponse.json({ success: true, event: rows[0] });
}

// UPDATE
export async function PUT(req: Request, { params }: Params) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await params;
  const { event_name, event_description, event_date } = await req.json();

  if (!event_name || !event_date) {
    return NextResponse.json(
      { success: false, message: 'Event name and date are required.' },
      { status: 400 }
    );
  }

  await pool.query(
    'UPDATE events SET event_name=?, event_description=?, event_date=? WHERE event_id=?',
    [event_name, event_description ?? null, event_date, id]
  );

  return NextResponse.json({ success: true });
}

// DELETE
export async function DELETE(_req: Request, { params }: Params) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await params;

  await pool.query('DELETE FROM events WHERE event_id=?', [id]);

  return NextResponse.json({ success: true });
}
