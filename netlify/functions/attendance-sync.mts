import type { Config } from '@netlify/functions';
import { getDatabase } from '@netlify/database';
import { LAB_GROUPS } from '../../src/data/timetableData.js';
import {
  AttendanceRecordRow,
  formatDbDate,
  normalizeAccountId,
} from './lib/whatsappLogic.mts';

const VALID_STATUSES = new Set(['present', 'absent', 'holiday']);

const isValidDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);

export default async (req: Request) => {
  const db = getDatabase();

  // GET /api/attendance?phone=919876543210
  if (req.method === 'GET') {
    const url = new URL(req.url);
    const phone = normalizeAccountId(url.searchParams.get('phone') || '');
    if (!phone) {
      return Response.json({ error: 'Valid phone or Telegram sync ID (tg:...) required' }, { status: 400 });
    }

    const [student] = await db.sql<{
      phone: string;
      name: string;
      reg_number: string;
      lab_group: 'GR1' | 'GR2' | 'GR3';
    }>`SELECT phone, name, reg_number, lab_group FROM students WHERE phone = ${phone}`;

    if (!student) {
      return Response.json({ student: null, records: {} });
    }

    const rows = await db.sql<AttendanceRecordRow>`
      SELECT attendance_date, period_index, status
      FROM attendance_records
      WHERE phone = ${phone}
    `;

    const records: Record<string, string> = {};
    rows.forEach((row) => {
      const dateStr = formatDbDate(row.attendance_date);
      records[`${dateStr}_period_${row.period_index}_${student.lab_group}`] = row.status;
    });

    return Response.json({
      student: {
        phone: student.phone,
        name: student.name,
        regNumber: student.reg_number,
        labGroup: student.lab_group,
      },
      records,
    });
  }

  // PUT /api/attendance — upsert student profile
  if (req.method === 'PUT') {
    const body = await req.json().catch(() => null);
    const phone = normalizeAccountId(body?.phone || '');
    if (!phone) {
      return Response.json({ error: 'Valid phone or Telegram sync ID (tg:...) required' }, { status: 400 });
    }
    const name = String(body?.name || '').trim().slice(0, 80);
    const regNumber = String(body?.regNumber || '').trim().toUpperCase().slice(0, 30);
    const labGroup = LAB_GROUPS.includes(body?.labGroup) ? body.labGroup : 'GR1';

    const [student] = await db.sql`
      INSERT INTO students (phone, name, reg_number, lab_group, updated_at)
      VALUES (${phone}, ${name}, ${regNumber}, ${labGroup}, NOW())
      ON CONFLICT (phone)
      DO UPDATE SET
        name = EXCLUDED.name,
        reg_number = EXCLUDED.reg_number,
        lab_group = EXCLUDED.lab_group,
        updated_at = NOW()
      RETURNING phone, name, reg_number, lab_group
    `;

    return Response.json({
      student: {
        phone: student.phone,
        name: student.name,
        regNumber: student.reg_number,
        labGroup: student.lab_group,
      },
    });
  }

  // POST /api/attendance — mark, unmark, batch mark, or clear a day
  if (req.method === 'POST') {
    const body = await req.json().catch(() => null);
    const phone = normalizeAccountId(body?.phone || '');
    const action = String(body?.action || '');
    if (!phone) {
      return Response.json({ error: 'Valid phone or Telegram sync ID (tg:...) required' }, { status: 400 });
    }

    // Ensure student row exists before inserting records
    const labGroup = LAB_GROUPS.includes(body?.labGroup) ? body.labGroup : 'GR1';
    await db.sql`
      INSERT INTO students (phone, lab_group)
      VALUES (${phone}, ${labGroup})
      ON CONFLICT (phone) DO NOTHING
    `;

    if (action === 'mark') {
      const dateStr = String(body?.date || '');
      const periodIndex = Number(body?.periodIndex);
      const status = body?.status;

      if (!isValidDate(dateStr) || !Number.isInteger(periodIndex) || periodIndex < 0) {
        return Response.json({ error: 'Invalid date or periodIndex' }, { status: 400 });
      }

      if (status === null) {
        await db.sql`
          DELETE FROM attendance_records
          WHERE phone = ${phone}
            AND attendance_date = ${dateStr}
            AND period_index = ${periodIndex}
        `;
      } else if (VALID_STATUSES.has(status)) {
        await db.sql`
          INSERT INTO attendance_records (phone, attendance_date, period_index, status, updated_at)
          VALUES (${phone}, ${dateStr}, ${periodIndex}, ${status}, NOW())
          ON CONFLICT (phone, attendance_date, period_index)
          DO UPDATE SET status = EXCLUDED.status, updated_at = NOW()
        `;
      } else {
        return Response.json({ error: 'Invalid status' }, { status: 400 });
      }

      return Response.json({ ok: true });
    }

    if (action === 'batch') {
      const dateStr = String(body?.date || '');
      const periodIndices = Array.isArray(body?.periodIndices) ? body.periodIndices : [];
      const status = body?.status;
      if (!isValidDate(dateStr) || !VALID_STATUSES.has(status)) {
        return Response.json({ error: 'Invalid date or status' }, { status: 400 });
      }

      const client = await db.pool.connect();
      try {
        await client.query('BEGIN');
        for (const rawIdx of periodIndices) {
          const idx = Number(rawIdx);
          if (!Number.isInteger(idx) || idx < 0) continue;
          await client.query(
            `INSERT INTO attendance_records (phone, attendance_date, period_index, status, updated_at)
             VALUES ($1, $2, $3, $4, NOW())
             ON CONFLICT (phone, attendance_date, period_index)
             DO UPDATE SET status = EXCLUDED.status, updated_at = NOW()`,
            [phone, dateStr, idx, status]
          );
        }
        await client.query('COMMIT');
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
      return Response.json({ ok: true });
    }

    if (action === 'clear') {
      const dateStr = String(body?.date || '');
      if (!isValidDate(dateStr)) {
        return Response.json({ error: 'Invalid date' }, { status: 400 });
      }
      await db.sql`
        DELETE FROM attendance_records
        WHERE phone = ${phone} AND attendance_date = ${dateStr}
      `;
      return Response.json({ ok: true });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  }

  return new Response('Method not allowed', { status: 405 });
};

export const config: Config = {
  path: '/api/attendance',
  method: ['GET', 'POST', 'PUT'],
};
