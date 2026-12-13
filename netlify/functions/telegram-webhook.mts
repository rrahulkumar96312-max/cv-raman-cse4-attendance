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
  parseWhatsAppCommand,
} from './lib/whatsappLogic.mts';

const QUICK_KEYBOARD = {
  keyboard: [
    [{ text: 'today' }, { text: 'status' }],
    [{ text: 'all p' }, { text: 'all a' }, { text: 'clear' }],
  ],
  resize_keyboard: true,
  is_persistent: true,
};

const sendTelegramText = async (chatId: number | string, text: string): Promise<void> => {
  const token = Netlify.env.get('TELEGRAM_BOT_TOKEN');
  if (!token) {
    console.warn('Missing TELEGRAM_BOT_TOKEN; skipping reply.');
    return;
  }

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: text.slice(0, 4096),
      parse_mode: 'Markdown',
      reply_markup: QUICK_KEYBOARD,
    }),
  });

  if (!res.ok) {
    // Fallback without Markdown in case user input had special chars
    const errText = await res.text().catch(() => '');
    console.error('Telegram send failed (retrying plain):', res.status, errText);
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: text.slice(0, 4096).replace(/\*/g, ''),
        reply_markup: QUICK_KEYBOARD,
      }),
    }).catch(() => {});
  }
};

const ensureStudent = async (
  db: ReturnType<typeof getDatabase>,
  accountId: string,
  firstName: string
) => {
  await db.sql`
    INSERT INTO students (phone, name)
    VALUES (${accountId}, ${firstName})
    ON CONFLICT (phone) DO NOTHING
  `;
  const [student] = await db.sql<{
    phone: string;
    name: string;
    reg_number: string;
    lab_group: 'GR1' | 'GR2' | 'GR3';
  }>`SELECT phone, name, reg_number, lab_group FROM students WHERE phone = ${accountId}`;
  return student;
};

const handleCommand = async (
  db: ReturnType<typeof getDatabase>,
  accountId: string,
  firstName: string,
  rawText: string
): Promise<string> => {
  const student = await ensureStudent(db, accountId, firstName);
  const labGroup = student.lab_group || 'GR1';
  const today = getTodayIST();
  const periods = getAcademicPeriods(today, labGroup);

  // Allow Telegram slash commands like /start, /today, /status, /id
  const normalizedText = rawText.trim().replace(/^\//, '').replace(/@\w+/, '');
  if (normalizedText.toLowerCase() === 'id') {
    return `🔑 Your PWA Sync ID:\n\`${accountId}\`\n\nPaste this in *cvatt.netlify.app → 4th Sem CSE → Sync ID* to sync with the web app.`;
  }

  const cmd = parseWhatsAppCommand(normalizedText);

  if (cmd.type === 'help') {
    return `${formatHelpMessage(labGroup)}\n\n• *id* — Get your PWA sync ID\n\n_Tip: Use the buttons below for 1-tap marking!_`;
  }

  if (cmd.type === 'group') {
    await db.sql`
      UPDATE students
      SET lab_group = ${cmd.group}, updated_at = NOW()
      WHERE phone = ${accountId}
    `;
    return `✅ Lab group updated to *${cmd.group}*.\nTap *today* to see your ${cmd.group} classes.`;
  }

  if (cmd.type === 'name') {
    await db.sql`
      UPDATE students
      SET name = ${cmd.name}, updated_at = NOW()
      WHERE phone = ${accountId}
    `;
    return `✅ Name saved as *${cmd.name}*.`;
  }

  if (cmd.type === 'today') {
    const rows = await db.sql<AttendanceRecordRow>`
      SELECT attendance_date, period_index, status
      FROM attendance_records
      WHERE phone = ${accountId} AND attendance_date = ${today}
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
      WHERE phone = ${accountId}
    `;
    return formatStatusMessage(labGroup, rows);
  }

  if (cmd.type === 'clear') {
    await db.sql`
      DELETE FROM attendance_records
      WHERE phone = ${accountId} AND attendance_date = ${today}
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
          [accountId, today, p.index, cmd.status]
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
      WHERE phone = ${accountId}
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
      return `❓ Could not find "*${cmd.target}*" in today's schedule.\nTap *today* to see class numbers and subjects.`;
    }

    await db.sql`
      INSERT INTO attendance_records (phone, attendance_date, period_index, status, updated_at)
      VALUES (${accountId}, ${today}, ${period.index}, ${cmd.status}, NOW())
      ON CONFLICT (phone, attendance_date, period_index)
      DO UPDATE SET status = EXCLUDED.status, updated_at = NOW()
    `;

    const badge =
      cmd.status === 'present' ? '✅ Present' : cmd.status === 'absent' ? '❌ Absent' : '⚪ Off';
    return `${badge}: *${period.name}* (${period.time})\nTap *status* for your updated % or *today* for the list.`;
  }

  return `❓ Didn't understand "*${cmd.raw}*".\n\n${formatHelpMessage(labGroup)}`;
};

export default async (req: Request) => {
  // Simple health check on GET
  if (req.method === 'GET') {
    return Response.json({ ok: true, bot: 'cvrp-cse4-telegram' });
  }

  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const secret = Netlify.env.get('TELEGRAM_WEBHOOK_SECRET');
  if (secret) {
    const headerSecret = req.headers.get('x-telegram-bot-api-secret-token');
    if (headerSecret !== secret) {
      return new Response('Unauthorized', { status: 401 });
    }
  }

  let update: any;
  try {
    update = await req.json();
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  const msg = update?.message;
  const chatId = msg?.chat?.id;
  const text = typeof msg?.text === 'string' ? msg.text : '';
  if (!chatId || !text) {
    return new Response('OK', { status: 200 });
  }

  const accountId = `tg:${chatId}`;
  const firstName = String(msg?.from?.first_name || '').trim().slice(0, 60);

  try {
    const db = getDatabase();
    const reply = await handleCommand(db, accountId, firstName, text);
    await sendTelegramText(chatId, reply);
  } catch (err) {
    console.error('Telegram webhook error:', err);
  }

  return new Response('OK', { status: 200 });
};

export const config: Config = {
  path: '/api/telegram/webhook',
  method: ['GET', 'POST'],
};
