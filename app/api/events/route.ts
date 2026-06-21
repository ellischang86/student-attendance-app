import pool from '@/lib/db';
import { NextResponse } from 'next/server';

export async function GET() {
  const [rows]: any = await pool.query(
    'SELECT * FROM events ORDER BY event_date DESC'
  );
  return NextResponse.json(rows);
}