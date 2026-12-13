import type { Config } from '@netlify/functions';
import { getDatabase } from '@netlify/database';
import {
  AttendanceRecordRow,
  AttendanceStatus,
  findPeriodByTarget,
  formatHelpMessage,
  formatStatusMessage,
  formatTodayMessage,
  getAcademicPeriods,
  getTodayIST,
  normalizePhone,
  parseWhatsAppCommand,
} from './lib/whatsappLogic.mts';

const GRAPH_API_VERSION = 'v21.0';

const verifySignature = async (
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string
): Promise<boolean> => {
  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) return false;
  const expectedHex = signatureHeader.slice(7).toLowerCase();

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(appSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody));
  const actualHex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  if (actualHex.length !== expectedHex.length) return false;
  let diff = 0;
  for (let i = 0; i < actualHex.length; i++) {
    diff |= actualHex.charCodeAt(i) ^ expectedHex.charCodeAt(i);
  }
  return diff === 0;
};

const sendWhatsAppText = async (to: string, body: string): Promise<void> => {
  const token = Netlify.env.get('WHATSAPP_ACCESS_TOKEN');
  const phoneNumberId = Netlify.env.get('WHATSAPP_PHONE_NUMBER_ID');
  if (!token || !phoneNumberId) {
    console.warn('Missing WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID; skipping reply.');
    return;
  }

  const url = `https://graph.facebook.com/${GRAPH_API_VERSION}/${phoneNumberId}/messages`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body: body.slice(0, 4096) },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    console.error('WhatsApp send failed:', res.status, errText);
  }
};

const ensureStudent = async (db: ReturnType<typeof getDatabase>, phone: string) => {
  await db.sql`
    INSERT INTO students (phone)
    VALUES (${phone})
    ON CONFLICT (phone) DO NOTHING
  `;
  const [student] = await db.sql<{
    phone: string;
    name: string;
    reg_number: string;
    lab_group: 'GR1' | 'GR2' | 'GR3';
  }>`SELECT phone, name, reg_number, lab_group FROM students WHERE phone = ${phone}`;
  return student;
};

const handleCommand = async (
  db: ReturnType<typeof getDatabase>,
  phone: string,
  text: string
): Promise<string> => {
  const student = await ensureStudent(db, phone);
  const labGroup = student.lab_group || 'GR1';
  const today = getTodayIST();
  const periods = getAcademicPeriods(today, labGroup);
  const cmd = parseWhatsAppCommand(text);

  if (cmd.type === 'help') {
    return formatHelpMessage(labGroup);
  }

  if (cmd.type === 'group') {
    await db.sql`
      UPDATE students
      SET lab_group = ${cmd.group}, updated_at = NOW()
      WHERE phone = ${phone}
    `;
    return `✅ Lab group updated to *${cmd.group}*.\nSend *today* to see your ${cmd.group} classes.`;
  }

  if (cmd.type === 'name') {
    await db.sql`
      UPDATE students
      SET name = ${cmd.name}, updated_at = NOW()
      WHERE phone = ${phone}
    `;
    return `✅ Name saved as *${cmd.name}*.`;
  }

  if (cmd.type === 'today') {
    const rows = await db.sql<AttendanceRecordRow>`
      SELECT attendance_date, period_index, status
      FROM attendance_records
      WHERE phone = ${phone} AND attendance_date = ${today}
    `;
    const map: Record<number, AttendanceStatus> = {};
    rows.forEach((r) => {
      map[Number(r.period_index)] = r.status;
    });
    return formatTodayMessage(today, labGroup, periods, map);
  }

  if (cmd.type === 'status') {
    const rows = await db.sql<AttendanceRecordRow>`
      SELECT attendance_date, period_index, status
      FROM attendance_records
      WHERE phone = ${phone}
    `;
    return formatStatusMessage(labGroup, rows);
  }

  if (cmd.type === 'clear') {
    await db.sql`
      DELETE FROM attendance_records
      WHERE phone = ${phone} AND attendance_date = ${today}
    `;
    return `🗑️ Cleared all marks for *${today}*.`;
  }

  if (cmd.type === 'all') {
    if (periods.length === 0) {
      return `📅 *${today}* is Sunday — no classes to mark.`;
    }
    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      for (const p of periods) {
        await client.query(
          `INSERT INTO attendance_records (phone, attendance_date, period_index, status, updated_at)
           VALUES ($1, $2, $3, $4, NOW())
           ON CONFLICT (phone, attendance_date, period_index)
           DO UPDATE SET status = EXCLUDED.status, updated_at = NOW()`,
          [phone, today, p.index, cmd.status]
        );
      }
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }

    const rows = await db.sql<AttendanceRecordRow>`
      SELECT attendance_date, period_index, status
      FROM attendance_records
      WHERE phone = ${phone}
    `;
    const label = cmd.status === 'present' ? '✅ Marked ALL PRESENT' : '❌ Marked ALL ABSENT';
    return `${label} for *${today}* (${periods.length} classes).\n\n${formatStatusMessage(labGroup, rows)}`;
  }

  if (cmd.type === 'mark') {
    if (periods.length === 0) {
      return `📅 *${today}* is Sunday — no classes to mark.`;
    }
    const period = findPeriodByTarget(periods, cmd.target);
    if (!period) {
      return `❓ Could not find "*${cmd.target}*" in today's schedule.\nSend *today* to see the class numbers and subject names.`;
    }

    await db.sql`
      INSERT INTO attendance_records (phone, attendance_date, period_index, status, updated_at)
      VALUES (${phone}, ${today}, ${period.index}, ${cmd.status}, NOW())
      ON CONFLICT (phone, attendance_date, period_index)
      DO UPDATE SET status = EXCLUDED.status, updated_at = NOW()
    `;

    const badge =
      cmd.status === 'present' ? '✅ Present' : cmd.status === 'absent' ? '❌ Absent' : '⚪ Off';
    return `${badge}: *${period.name}* (${period.time})\nSend *status* to view your updated % or *today* for the list.`;
  }

  return `❓ Didn't understand "*${cmd.raw}*".\n\n${formatHelpMessage(labGroup)}`;
};

export default async (req: Request) => {
  // 1. Meta Webhook Verification (GET)
  if (req.method === 'GET') {
    const url = new URL(req.url);
    const mode = url.searchParams.get('hub.mode');
    const token = url.searchParams.get('hub.verify_token');
    const challenge = url.searchParams.get('hub.challenge');
    const expectedToken = Netlify.env.get('WHATSAPP_VERIFY_TOKEN');

    if (mode === 'subscribe' && expectedToken && token === expectedToken && challenge) {
      return new Response(challenge, { status: 200 });
    }
    return new Response('Forbidden', { status: 403 });
  }

  // 2. Incoming WhatsApp Messages (POST)
  if (req.method === 'POST') {
    const rawBody = await req.text();
    const appSecret = Netlify.env.get('WHATSAPP_APP_SECRET');
    if (appSecret) {
      const ok = await verifySignature(
        rawBody,
        req.headers.get('x-hub-signature-256'),
        appSecret
      );
      if (!ok) {
        return new Response('Invalid signature', { status: 401 });
      }
    }

    let payload: any;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return new Response('Invalid JSON', { status: 400 });
    }

    const db = getDatabase();
    const entries = Array.isArray(payload?.entry) ? payload.entry : [];

    for (const entry of entries) {
      const changes = Array.isArray(entry?.changes) ? entry.changes : [];
      for (const change of changes) {
        const messages = Array.isArray(change?.value?.messages) ? change.value.messages : [];
        for (const msg of messages) {
          const from = normalizePhone(msg?.from || '');
          const textBody = msg?.type === 'text' ? String(msg?.text?.body || '') : '';
          if (!from || !textBody) continue;

          try {
            const reply = await handleCommand(db, from, textBody);
            await sendWhatsAppText(from, reply);
          } catch (err) {
            console.error('Failed handling WhatsApp message:', err);
          }
        }
      }
    }

    // Always acknowledge 200 to Meta so it doesn't retry endlessly
    return new Response('EVENT_RECEIVED', { status: 200 });
  }

  return new Response('Method not allowed', { status: 405 });
};

export const config: Config = {
  path: '/api/whatsapp/webhook',
  method: ['GET', 'POST'],
};
