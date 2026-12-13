import type { Config } from '@netlify/functions';
import { getDatabase } from '@netlify/database';
import {
  AcademicPeriod,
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

const VALID_STATUSES = new Set<AttendanceStatus>(['present', 'absent', 'holiday']);

const getNextDayStr = (dateStr: string): string => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return dt.toISOString().slice(0, 10);
};

const buildTodayInlineKeyboard = (
  dateStr: string,
  periods: AcademicPeriod[],
  statusByIndex: Record<number, AttendanceStatus>
) => {
  const rows = periods.map((p) => {
    const current = statusByIndex[p.index];
    const label = `${p.short}${p.weight > 1 ? ` ${p.weight}h` : ''}`;
    const pText = current === 'present' ? '✅ P' : 'P';
    const aText = current === 'absent' ? '❌ A' : 'A';
    const oText = current === 'holiday' ? '⚪ Off' : 'Off';

    return [
      { text: `${label}`, callback_data: `mark:${dateStr}:${p.index}:present` },
      { text: pText, callback_data: `mark:${dateStr}:${p.index}:present` },
      { text: aText, callback_data: `mark:${dateStr}:${p.index}:absent` },
      { text: oText, callback_data: `mark:${dateStr}:${p.index}:holiday` },
    ];
  });

  if (periods.length > 0) {
    rows.push([
      { text: '✅ All P', callback_data: `all:${dateStr}:present` },
      { text: '❌ All A', callback_data: `all:${dateStr}:absent` },
      { text: '🔄 Status', callback_data: `status:${dateStr}` },
    ]);
  } else {
    const nextDay = getNextDayStr(dateStr);
    rows.push([
      { text: `📅 View Next Day (${nextDay})`, callback_data: `day:${nextDay}` },
      { text: '🔄 Status', callback_data: `status:${dateStr}` },
    ]);
  }

  return { inline_keyboard: rows };
};

const callTelegram = async (method: string, payload: Record<string, unknown>) => {
  const token = Netlify.env.get('TELEGRAM_BOT_TOKEN');
  if (!token) {
    console.warn(`Missing TELEGRAM_BOT_TOKEN; skipping ${method}.`);
    return null;
  }

  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    console.error(`Telegram ${method} failed:`, res.status, errText);
    return null;
  }
  return res.json().catch(() => null);
};

const sendTelegramText = async (
  chatId: number | string,
  text: string,
  replyMarkup: Record<string, unknown> = QUICK_KEYBOARD
): Promise<void> => {
  const ok = await callTelegram('sendMessage', {
    chat_id: chatId,
    text: text.slice(0, 4096),
    parse_mode: 'Markdown',
    reply_markup: replyMarkup,
  });

  if (!ok) {
    await callTelegram('sendMessage', {
      chat_id: chatId,
      text: text.slice(0, 4096).replace(/\*/g, ''),
      reply_markup: replyMarkup,
    });
  }
};

const editTelegramMessage = async (
  chatId: number | string,
  messageId: number,
  text: string,
  replyMarkup: Record<string, unknown>
): Promise<void> => {
  await callTelegram('editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text: text.slice(0, 4096),
    parse_mode: 'Markdown',
    reply_markup: replyMarkup,
  });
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

const loadDayStatusMap = async (
  db: ReturnType<typeof getDatabase>,
  accountId: string,
  dateStr: string
): Promise<Record<number, AttendanceStatus>> => {
  const rows = await db.sql<AttendanceRecordRow>`
    SELECT attendance_date, period_index, status
    FROM attendance_records
    WHERE phone = ${accountId} AND attendance_date = ${dateStr}
  `;
  const map: Record<number, AttendanceStatus> = {};
  rows.forEach((r) => {
    map[Number(r.period_index)] = r.status;
  });
  return map;
};

const buildTodayPayload = async (
  db: ReturnType<typeof getDatabase>,
  accountId: string,
  labGroup: string,
  dateStr: string
) => {
  const periods = getAcademicPeriods(dateStr, labGroup);
  const map = await loadDayStatusMap(db, accountId, dateStr);
  const text = formatTodayMessage(dateStr, labGroup, periods, map);
  const inlineMarkup = buildTodayInlineKeyboard(dateStr, periods, map);
  return { text, inlineMarkup, periods };
};

const handleCallbackQuery = async (
  db: ReturnType<typeof getDatabase>,
  callbackQuery: any
): Promise<void> => {
  const queryId = callbackQuery?.id;
  const data = String(callbackQuery?.data || '');
  const chatId = callbackQuery?.message?.chat?.id;
  const messageId = callbackQuery?.message?.message_id;
  const firstName = String(callbackQuery?.from?.first_name || '').trim().slice(0, 60);

  if (!queryId || !chatId || !messageId || !data) return;

  const accountId = `tg:${chatId}`;
  const student = await ensureStudent(db, accountId, firstName);
  const labGroup = student.lab_group || 'GR1';

  const parts = data.split(':');
  const action = parts[0];
  const dateStr = parts[1];

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || '')) {
    await callTelegram('answerCallbackQuery', { callback_query_id: queryId });
    return;
  }

  if (action === 'day') {
    await callTelegram('answerCallbackQuery', { callback_query_id: queryId });
    const updated = await buildTodayPayload(db, accountId, labGroup, dateStr);
    await editTelegramMessage(chatId, messageId, updated.text, updated.inlineMarkup);
    return;
  }

  if (action === 'status') {
    await callTelegram('answerCallbackQuery', { callback_query_id: queryId });
    const rows = await db.sql<AttendanceRecordRow>`
      SELECT attendance_date, period_index, status
      FROM attendance_records
      WHERE phone = ${accountId}
    `;
    await sendTelegramText(chatId, formatStatusMessage(labGroup, rows));
    return;
  }

  if (action === 'mark') {
    const periodIndex = Number(parts[2]);
    const status = parts[3] as AttendanceStatus;
    if (!Number.isInteger(periodIndex) || !VALID_STATUSES.has(status)) {
      await callTelegram('answerCallbackQuery', { callback_query_id: queryId });
      return;
    }

    const currentMap = await loadDayStatusMap(db, accountId, dateStr);
    const toggledOff = currentMap[periodIndex] === status;

    if (toggledOff) {
      await db.sql`
        DELETE FROM attendance_records
        WHERE phone = ${accountId}
          AND attendance_date = ${dateStr}
          AND period_index = ${periodIndex}
      `;
    } else {
      await db.sql`
        INSERT INTO attendance_records (phone, attendance_date, period_index, status, updated_at)
        VALUES (${accountId}, ${dateStr}, ${periodIndex}, ${status}, NOW())
        ON CONFLICT (phone, attendance_date, period_index)
        DO UPDATE SET status = EXCLUDED.status, updated_at = NOW()
      `;
    }

    const periods = getAcademicPeriods(dateStr, labGroup);
    const period = periods.find((p) => p.index === periodIndex);
    const toast = toggledOff
      ? `Cleared ${period?.short || 'class'}`
      : `${status === 'present' ? '✅ Present' : status === 'absent' ? '❌ Absent' : '⚪ Off'}: ${
          period?.short || 'class'
        }`;

    await callTelegram('answerCallbackQuery', {
      callback_query_id: queryId,
      text: toast,
    });

    const updated = await buildTodayPayload(db, accountId, labGroup, dateStr);
    await editTelegramMessage(chatId, messageId, updated.text, updated.inlineMarkup);
    return;
  }

  if (action === 'all') {
    const status = parts[2] as 'present' | 'absent';
    if (status !== 'present' && status !== 'absent') {
      await callTelegram('answerCallbackQuery', { callback_query_id: queryId });
      return;
    }

    const periods = getAcademicPeriods(dateStr, labGroup);
    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      for (const p of periods) {
        await client.query(
          `INSERT INTO attendance_records (phone, attendance_date, period_index, status, updated_at)
           VALUES ($1, $2, $3, $4, NOW())
           ON CONFLICT (phone, attendance_date, period_index)
           DO UPDATE SET status = EXCLUDED.status, updated_at = NOW()`,
          [accountId, dateStr, p.index, status]
        );
      }
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }

    await callTelegram('answerCallbackQuery', {
      callback_query_id: queryId,
      text: status === 'present' ? '✅ All marked Present' : '❌ All marked Absent',
    });

    const updated = await buildTodayPayload(db, accountId, labGroup, dateStr);
    await editTelegramMessage(chatId, messageId, updated.text, updated.inlineMarkup);
    return;
  }

  await callTelegram('answerCallbackQuery', { callback_query_id: queryId });
};

const handleTextMessage = async (
  db: ReturnType<typeof getDatabase>,
  chatId: number | string,
  accountId: string,
  firstName: string,
  rawText: string
): Promise<void> => {
  const student = await ensureStudent(db, accountId, firstName);
  const labGroup = student.lab_group || 'GR1';
  const today = getTodayIST();
  const periods = getAcademicPeriods(today, labGroup);

  // Allow Telegram slash commands like /start, /today, /status, /id
  const normalizedText = rawText.trim().replace(/^\//, '').replace(/@\w+/, '');
  if (normalizedText.toLowerCase() === 'id') {
    await sendTelegramText(
      chatId,
      `🔑 Your PWA Sync ID:\n\`${accountId}\`\n\nPaste this in *cvatt.netlify.app → 4th Sem CSE → Telegram Sync ID* to sync with the web app.`
    );
    return;
  }

  const cmd = parseWhatsAppCommand(normalizedText);

  if (cmd.type === 'help' || cmd.type === 'today') {
    const { text, inlineMarkup } = await buildTodayPayload(db, accountId, labGroup, today);
    const body =
      cmd.type === 'help'
        ? `👋 *CVRP CSE 4th Sem (${labGroup})*\nTap *P* / *A* / *Off* below to mark attendance:\n\n${text}`
        : text;
    await sendTelegramText(chatId, body, inlineMarkup);
    return;
  }

  if (cmd.type === 'group') {
    await db.sql`
      UPDATE students
      SET lab_group = ${cmd.group}, updated_at = NOW()
      WHERE phone = ${accountId}
    `;
    const { text, inlineMarkup } = await buildTodayPayload(db, accountId, cmd.group, today);
    await sendTelegramText(chatId, `✅ Lab group updated to *${cmd.group}*.\n\n${text}`, inlineMarkup);
    return;
  }

  if (cmd.type === 'name') {
    await db.sql`
      UPDATE students
      SET name = ${cmd.name}, updated_at = NOW()
      WHERE phone = ${accountId}
    `;
    await sendTelegramText(chatId, `✅ Name saved as *${cmd.name}*.`);
    return;
  }

  if (cmd.type === 'status') {
    const rows = await db.sql<AttendanceRecordRow>`
      SELECT attendance_date, period_index, status
      FROM attendance_records
      WHERE phone = ${accountId}
    `;
    await sendTelegramText(chatId, formatStatusMessage(labGroup, rows));
    return;
  }

  if (cmd.type === 'clear') {
    await db.sql`
      DELETE FROM attendance_records
      WHERE phone = ${accountId} AND attendance_date = ${today}
    `;
    const { text, inlineMarkup } = await buildTodayPayload(db, accountId, labGroup, today);
    await sendTelegramText(chatId, `🗑️ Cleared marks for *${today}*.\n\n${text}`, inlineMarkup);
    return;
  }

  if (cmd.type === 'all') {
    if (periods.length === 0) {
      await sendTelegramText(chatId, `📅 *${today}* is Sunday — no classes to mark.`);
      return;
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

    const { text, inlineMarkup } = await buildTodayPayload(db, accountId, labGroup, today);
    const label = cmd.status === 'present' ? '✅ Marked ALL PRESENT' : '❌ Marked ALL ABSENT';
    await sendTelegramText(chatId, `${label}\n\n${text}`, inlineMarkup);
    return;
  }

  if (cmd.type === 'mark') {
    if (periods.length === 0) {
      await sendTelegramText(chatId, `📅 *${today}* is Sunday — no classes to mark.`);
      return;
    }
    const period = findPeriodByTarget(periods, cmd.target);
    if (!period) {
      await sendTelegramText(
        chatId,
        `❓ Could not find "*${cmd.target}*" in today's schedule.\nTap *today* to use the subject buttons.`
      );
      return;
    }

    await db.sql`
      INSERT INTO attendance_records (phone, attendance_date, period_index, status, updated_at)
      VALUES (${accountId}, ${today}, ${period.index}, ${cmd.status}, NOW())
      ON CONFLICT (phone, attendance_date, period_index)
      DO UPDATE SET status = EXCLUDED.status, updated_at = NOW()
    `;

    const { text, inlineMarkup } = await buildTodayPayload(db, accountId, labGroup, today);
    await sendTelegramText(chatId, text, inlineMarkup);
    return;
  }

  await sendTelegramText(
    chatId,
    `❓ Didn't understand "*${cmd.raw}*".\n\n${formatHelpMessage(labGroup)}`
  );
};

export default async (req: Request) => {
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

  const db = getDatabase();

  try {
    if (update?.callback_query) {
      await handleCallbackQuery(db, update.callback_query);
      return new Response('OK', { status: 200 });
    }

    const msg = update?.message;
    const chatId = msg?.chat?.id;
    const text = typeof msg?.text === 'string' ? msg.text : '';
    if (chatId && text) {
      const accountId = `tg:${chatId}`;
      const firstName = String(msg?.from?.first_name || '').trim().slice(0, 60);
      await handleTextMessage(db, chatId, accountId, firstName, text);
    }
  } catch (err) {
    console.error('Telegram webhook error:', err);
  }

  return new Response('OK', { status: 200 });
};

export const config: Config = {
  path: '/api/telegram/webhook',
  method: ['GET', 'POST'],
};
