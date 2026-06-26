import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { requireAdmin, requireAuth } from '@/lib/auth';

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await params;

  const [groups]: any = await pool.query(
    `
    SELECT
      eg.*,
      COUNT(egm.student_id) AS member_count
    FROM event_groups eg
    LEFT JOIN event_group_members egm ON egm.group_id = eg.group_id
    WHERE eg.event_id = ?
    GROUP BY eg.group_id
    ORDER BY eg.group_name ASC
    `,
    [id]
  );

  return NextResponse.json(groups);
}

export async function POST(req: Request, { params }: Params) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await params;
  const { group_name, group_leaders } = await req.json();

  if (!group_name || !group_name.trim()) {
    return NextResponse.json(
      { success: false, message: 'Group name is required.' },
      { status: 400 }
    );
  }

  await pool.query(
    `INSERT INTO event_groups (event_id, group_name, group_leaders) VALUES (?, ?, ?)`,
    [id, group_name.trim(), group_leaders?.trim() || null]
  );

  return NextResponse.json({ success: true });
}

export async function PUT(req: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { group_id, group_name, group_leaders } = await req.json();

  if (!group_id || !group_name || !group_name.trim()) {
    return NextResponse.json(
      { success: false, message: 'Group name is required.' },
      { status: 400 }
    );
  }

  await pool.query(
    `UPDATE event_groups SET group_name = ?, group_leaders = ? WHERE group_id = ?`,
    [group_name.trim(), group_leaders?.trim() || null, group_id]
  );

  return NextResponse.json({ success: true });
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { group_id } = await req.json();

  // event_group_members rows cascade-delete automatically via the
  // egm_ibfk_group foreign key, so no separate cleanup query is needed.
  await pool.query(`DELETE FROM event_groups WHERE group_id = ?`, [group_id]);

  return NextResponse.json({ success: true });
}
