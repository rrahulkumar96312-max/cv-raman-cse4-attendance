import { LAB_GROUPS, SUBJECTS } from '../src/data/timetableData.js';
import {
  AcademicPeriod,
  AttendanceRecordRow,
  AttendanceStatus,
  findPeriodByTarget,
  findSubjectKeyByQuery,
  formatDbDate,
  formatHelpMessage,
  formatStatusMessage,
  formatTodayMessage,
  getAcademicPeriods,
  getTodayIST,
  normalizeAccountId,
  parseWhatsAppCommand,
} from '../netlify/functions/lib/whatsappLogic.mts';

type D1Database = {
  prepare: (sql: string) => {
    bind: (...params: unknown[]) => {
      first: <T = Record<string, unknown>>() => Promise<T | null>;
      all: <T = Record<string, unknown>>() => Promise<{ results: T[] }>;
      run: () => Promise<unknown>;
    };
  };
  batch: (statements: unknown[]) => Promise<unknown[]>;
};

type Env = {
  DB: D1Database;
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
};

type StudentRow = {
  phone: string;
  name: string;
  reg_number: string;
  lab_group: 'GR1' | 'GR2' | 'GR3';
};

const VALID_STATUSES = new Set<AttendanceStatus>(['present', 'absent', 'holiday']);
const isValidDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);
const SUBJECT_MAP = SUBJECTS as Record<string, { short: string; name: string }>;

const QUICK_KEYBOARD = {
  keyboard: [
    [{ text: 'today' }, { text: 'status' }],
    [{ text: 'all p' }, { text: 'all a' }, { text: 'clear' }],
  ],
  resize_keyboard: true,
  is_persistent: true,
};

const getNextDayStr = (dateStr: string): string => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return dt.toISOString().slice(0, 10);
};

const buildTodayInlineKeyboard = (
  dateStr: string,
  periods: AcademicPeriod[],
  statusByIndex: Record<number, AttendanceStatus>,
  overrideByIndex: Record<number, string>
) => {
  const rows = periods.map((p) => {
    const current = statusByIndex[p.index];
    const overrideKey = overrideByIndex[p.index];
    const displayShort =
      overrideKey && SUBJECT_MAP[overrideKey] ? SUBJECT_MAP[overrideKey].short : p.short;
    const isSwapped = Boolean(overrideKey && overrideKey !== p.subjectKey);
    const label = `${isSwapped ? '⇄ ' : '⇄ '}${displayShort}${p.weight > 1 ? ` ${p.weight}h` : ''}`;
    const pText = current === 'present' ? '✅ P' : 'P';
    const aText = current === 'absent' ? '❌ A' : 'A';
    const oText = current === 'holiday' ? '⚪ Off' : 'Off';

    return [
      { text: label, callback_data: `pick:${dateStr}:${p.index}` },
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

const buildSubjectPickerKeyboard = (
  dateStr: string,
  periodIndex: number,
  defaultShort: string
) => {
  const entries = Object.entries(SUBJECT_MAP);
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  for (let i = 0; i < entries.length; i += 2) {
    const pair = entries.slice(i, i + 2).map(([key, subj]) => ({
      text: subj.short,
      callback_data: `setsub:${dateStr}:${periodIndex}:${key}`,
    }));
    rows.push(pair);
  }
  rows.push([
    { text: `↩️ Reset (${defaultShort})`, callback_data: `setsub:${dateStr}:${periodIndex}:reset` },
    { text: '⬅️ Back', callback_data: `day:${dateStr}` },
  ]);
  return { inline_keyboard: rows };
};

const callTelegram = async (
  env: Env,
  method: string,
  payload: Record<string, unknown>
) => {
  const token = env.TELEGRAM_BOT_TOKEN;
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
  env: Env,
  chatId: number | string,
  text: string,
  replyMarkup: Record<string, unknown> = QUICK_KEYBOARD
) => {
  const ok = await callTelegram(env, 'sendMessage', {
    chat_id: chatId,
    text: text.slice(0, 4096),
    parse_mode: 'Markdown',
    reply_markup: replyMarkup,
  });
  if (!ok) {
    await callTelegram(env, 'sendMessage', {
      chat_id: chatId,
      text: text.slice(0, 4096).replace(/\*/g, ''),
      reply_markup: replyMarkup,
    });
  }
};

const editTelegramMessage = async (
  env: Env,
  chatId: number | string,
  messageId: number,
  text: string,
  replyMarkup: Record<string, unknown>
) => {
  await callTelegram(env, 'editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text: text.slice(0, 4096),
    parse_mode: 'Markdown',
    reply_markup: replyMarkup,
  });
};

const ensureStudent = async (
  db: D1Database,
  accountId: string,
  firstName = '',
  labGroup = 'GR1'
): Promise<StudentRow> => {
  await db
    .prepare(`INSERT OR IGNORE INTO students (phone, name, lab_group) VALUES (?, ?, ?)`)
    .bind(accountId, firstName, labGroup)
    .run();

  const student = await db
    .prepare(`SELECT phone, name, reg_number, lab_group FROM students WHERE phone = ?`)
    .bind(accountId)
    .first<StudentRow>();

  return student || { phone: accountId, name: firstName, reg_number: '', lab_group: 'GR1' };
};

const loadDayState = async (
  db: D1Database,
  accountId: string,
  dateStr: string
): Promise<{
  statusByIndex: Record<number, AttendanceStatus>;
  overrideByIndex: Record<number, string>;
}> => {
  const { results } = await db
    .prepare(
      `SELECT attendance_date, period_index, status, subject_key
       FROM attendance_records
       WHERE phone = ? AND attendance_date = ?`
    )
    .bind(accountId, dateStr)
    .all<AttendanceRecordRow>();

  const statusByIndex: Record<number, AttendanceStatus> = {};
  const overrideByIndex: Record<number, string> = {};
  results.forEach((r) => {
    const idx = Number(r.period_index);
    statusByIndex[idx] = r.status;
    if (r.subject_key) overrideByIndex[idx] = r.subject_key;
  });
  return { statusByIndex, overrideByIndex };
};

const loadAllRecords = async (
  db: D1Database,
  accountId: string
): Promise<AttendanceRecordRow[]> => {
  const { results } = await db
    .prepare(
      `SELECT attendance_date, period_index, status, subject_key
       FROM attendance_records
       WHERE phone = ?`
    )
    .bind(accountId)
    .all<AttendanceRecordRow>();
  return results;
};

const upsertRecord = (
  db: D1Database,
  accountId: string,
  dateStr: string,
  periodIndex: number,
  status: AttendanceStatus,
  subjectKey: string | null = null
) =>
  db
    .prepare(
      `INSERT INTO attendance_records (phone, attendance_date, period_index, status, subject_key, updated_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT (phone, attendance_date, period_index)
       DO UPDATE SET
         status = excluded.status,
         subject_key = COALESCE(excluded.subject_key, attendance_records.subject_key),
         updated_at = datetime('now')`
    )
    .bind(accountId, dateStr, periodIndex, status, subjectKey);

const setSubjectOverride = async (
  db: D1Database,
  accountId: string,
  dateStr: string,
  periodIndex: number,
  subjectKey: string | null,
  fallbackStatus: AttendanceStatus = 'present'
) => {
  await db
    .prepare(
      `INSERT INTO attendance_records (phone, attendance_date, period_index, status, subject_key, updated_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT (phone, attendance_date, period_index)
       DO UPDATE SET subject_key = excluded.subject_key, updated_at = datetime('now')`
    )
    .bind(accountId, dateStr, periodIndex, fallbackStatus, subjectKey)
    .run();
};

const buildTodayPayload = async (
  db: D1Database,
  accountId: string,
  labGroup: string,
  dateStr: string
) => {
  const periods = getAcademicPeriods(dateStr, labGroup);
  const { statusByIndex, overrideByIndex } = await loadDayState(db, accountId, dateStr);
  const text = formatTodayMessage(dateStr, labGroup, periods, statusByIndex, overrideByIndex);
  const inlineMarkup = buildTodayInlineKeyboard(dateStr, periods, statusByIndex, overrideByIndex);
  return { text, inlineMarkup, periods };
};

const handleCallbackQuery = async (env: Env, callbackQuery: any) => {
  const queryId = callbackQuery?.id;
  const data = String(callbackQuery?.data || '');
  const chatId = callbackQuery?.message?.chat?.id;
  const messageId = callbackQuery?.message?.message_id;
  const firstName = String(callbackQuery?.from?.first_name || '').trim().slice(0, 60);

  if (!queryId || !chatId || !messageId || !data) return;

  const accountId = `tg:${chatId}`;
  const student = await ensureStudent(env.DB, accountId, firstName);
  const labGroup = student.lab_group || 'GR1';

  const parts = data.split(':');
  const action = parts[0];
  const dateStr = parts[1];

  if (!isValidDate(dateStr || '')) {
    await callTelegram(env, 'answerCallbackQuery', { callback_query_id: queryId });
    return;
  }

  if (action === 'day') {
    await callTelegram(env, 'answerCallbackQuery', { callback_query_id: queryId });
    const updated = await buildTodayPayload(env.DB, accountId, labGroup, dateStr);
    await editTelegramMessage(env, chatId, messageId, updated.text, updated.inlineMarkup);
    return;
  }

  if (action === 'pick') {
    const periodIndex = Number(parts[2]);
    const periods = getAcademicPeriods(dateStr, labGroup);
    const period = periods.find((p) => p.index === periodIndex);
    if (!period) {
      await callTelegram(env, 'answerCallbackQuery', { callback_query_id: queryId });
      return;
    }
    await callTelegram(env, 'answerCallbackQuery', { callback_query_id: queryId });
    const promptText = `⇄ *Change Subject for ${period.time}*\nScheduled: *${period.name}* (${period.short})\n\nPick the subject that was actually taught:`;
    await editTelegramMessage(
      env,
      chatId,
      messageId,
      promptText,
      buildSubjectPickerKeyboard(dateStr, periodIndex, period.short)
    );
    return;
  }

  if (action === 'setsub') {
    const periodIndex = Number(parts[2]);
    const chosen = parts[3];
    const periods = getAcademicPeriods(dateStr, labGroup);
    const period = periods.find((p) => p.index === periodIndex);
    if (!period) {
      await callTelegram(env, 'answerCallbackQuery', { callback_query_id: queryId });
      return;
    }

    const newKey =
      chosen === 'reset' || chosen === period.subjectKey
        ? null
        : SUBJECT_MAP[chosen]
        ? chosen
        : null;

    await setSubjectOverride(env.DB, accountId, dateStr, periodIndex, newKey, 'present');

    const toast = newKey
      ? `⇄ Changed to ${SUBJECT_MAP[newKey].short}`
      : `↩️ Reset to ${period.short}`;
    await callTelegram(env, 'answerCallbackQuery', { callback_query_id: queryId, text: toast });

    const updated = await buildTodayPayload(env.DB, accountId, labGroup, dateStr);
    await editTelegramMessage(env, chatId, messageId, updated.text, updated.inlineMarkup);
    return;
  }

  if (action === 'status') {
    await callTelegram(env, 'answerCallbackQuery', { callback_query_id: queryId });
    const rows = await loadAllRecords(env.DB, accountId);
    await sendTelegramText(env, chatId, formatStatusMessage(labGroup, rows));
    return;
  }

  if (action === 'mark') {
    const periodIndex = Number(parts[2]);
    const status = parts[3] as AttendanceStatus;
    if (!Number.isInteger(periodIndex) || !VALID_STATUSES.has(status)) {
      await callTelegram(env, 'answerCallbackQuery', { callback_query_id: queryId });
      return;
    }

    const { statusByIndex, overrideByIndex } = await loadDayState(env.DB, accountId, dateStr);
    const toggledOff = statusByIndex[periodIndex] === status;

    if (toggledOff) {
      await env.DB
        .prepare(
          `DELETE FROM attendance_records
           WHERE phone = ? AND attendance_date = ? AND period_index = ?`
        )
        .bind(accountId, dateStr, periodIndex)
        .run();
    } else {
      await upsertRecord(
        env.DB,
        accountId,
        dateStr,
        periodIndex,
        status,
        overrideByIndex[periodIndex] || null
      ).run();
    }

    const periods = getAcademicPeriods(dateStr, labGroup);
    const period = periods.find((p) => p.index === periodIndex);
    const activeKey = overrideByIndex[periodIndex] || period?.subjectKey;
    const shortName = (activeKey && SUBJECT_MAP[activeKey]?.short) || period?.short || 'class';

    const toast = toggledOff
      ? `Cleared ${shortName}`
      : `${status === 'present' ? '✅ Present' : status === 'absent' ? '❌ Absent' : '⚪ Off'}: ${shortName}`;

    await callTelegram(env, 'answerCallbackQuery', { callback_query_id: queryId, text: toast });
    const updated = await buildTodayPayload(env.DB, accountId, labGroup, dateStr);
    await editTelegramMessage(env, chatId, messageId, updated.text, updated.inlineMarkup);
    return;
  }

  if (action === 'all') {
    const status = parts[2] as 'present' | 'absent';
    if (status !== 'present' && status !== 'absent') {
      await callTelegram(env, 'answerCallbackQuery', { callback_query_id: queryId });
      return;
    }

    const periods = getAcademicPeriods(dateStr, labGroup);
    if (periods.length > 0) {
      await env.DB.batch(
        periods.map((p) => upsertRecord(env.DB, accountId, dateStr, p.index, status))
      );
    }

    await callTelegram(env, 'answerCallbackQuery', {
      callback_query_id: queryId,
      text: status === 'present' ? '✅ All marked Present' : '❌ All marked Absent',
    });
    const updated = await buildTodayPayload(env.DB, accountId, labGroup, dateStr);
    await editTelegramMessage(env, chatId, messageId, updated.text, updated.inlineMarkup);
    return;
  }

  await callTelegram(env, 'answerCallbackQuery', { callback_query_id: queryId });
};

const handleTelegramMessage = async (
  env: Env,
  chatId: number | string,
  accountId: string,
  firstName: string,
  rawText: string
) => {
  const student = await ensureStudent(env.DB, accountId, firstName);
  const labGroup = student.lab_group || 'GR1';
  const today = getTodayIST();
  const periods = getAcademicPeriods(today, labGroup);

  const normalizedText = rawText.trim().replace(/^\//, '').replace(/@\w+/, '');
  if (normalizedText.toLowerCase() === 'id') {
    await sendTelegramText(
      env,
      chatId,
      `🔑 Your PWA Sync ID:\n\`${accountId}\`\n\nPaste this in *4th Sem CSE → Telegram Sync ID* to sync with the web app.`
    );
    return;
  }

  const cmd = parseWhatsAppCommand(normalizedText);

  if (cmd.type === 'help' || cmd.type === 'today') {
    const { text, inlineMarkup } = await buildTodayPayload(env.DB, accountId, labGroup, today);
    const body =
      cmd.type === 'help'
        ? `👋 *CVRP CSE 4th Sem (${labGroup})*\nTap *P* / *A* / *Off* or *⇄ Subject* to swap a class:\n\n${text}`
        : text;
    await sendTelegramText(env, chatId, body, inlineMarkup);
    return;
  }

  if (cmd.type === 'group') {
    await env.DB
      .prepare(`UPDATE students SET lab_group = ?, updated_at = datetime('now') WHERE phone = ?`)
      .bind(cmd.group, accountId)
      .run();
    const { text, inlineMarkup } = await buildTodayPayload(env.DB, accountId, cmd.group, today);
    await sendTelegramText(env, chatId, `✅ Lab group updated to *${cmd.group}*.\n\n${text}`, inlineMarkup);
    return;
  }

  if (cmd.type === 'name') {
    await env.DB
      .prepare(`UPDATE students SET name = ?, updated_at = datetime('now') WHERE phone = ?`)
      .bind(cmd.name, accountId)
      .run();
    await sendTelegramText(env, chatId, `✅ Name saved as *${cmd.name}*.`);
    return;
  }

  if (cmd.type === 'status') {
    const rows = await loadAllRecords(env.DB, accountId);
    await sendTelegramText(env, chatId, formatStatusMessage(labGroup, rows));
    return;
  }

  if (cmd.type === 'clear') {
    await env.DB
      .prepare(`DELETE FROM attendance_records WHERE phone = ? AND attendance_date = ?`)
      .bind(accountId, today)
      .run();
    const { text, inlineMarkup } = await buildTodayPayload(env.DB, accountId, labGroup, today);
    await sendTelegramText(env, chatId, `🗑️ Cleared marks for *${today}*.\n\n${text}`, inlineMarkup);
    return;
  }

  if (cmd.type === 'all') {
    if (periods.length === 0) {
      await sendTelegramText(chatId, `📅 *${today}* is Sunday — no classes to mark.`);
      return;
    }
    await env.DB.batch(
      periods.map((p) => upsertRecord(env.DB, accountId, today, p.index, cmd.status))
    );
    const { text, inlineMarkup } = await buildTodayPayload(env.DB, accountId, labGroup, today);
    const label = cmd.status === 'present' ? '✅ Marked ALL PRESENT' : '❌ Marked ALL ABSENT';
    await sendTelegramText(env, chatId, `${label}\n\n${text}`, inlineMarkup);
    return;
  }

  if (cmd.type === 'swap') {
    if (periods.length === 0) {
      await sendTelegramText(env, chatId, `📅 *${today}* is Sunday — no classes today.`);
      return;
    }
    const period = findPeriodByTarget(periods, cmd.target);
    if (!period) {
      await sendTelegramText(
        env,
        chatId,
        `❓ Could not find "*${cmd.target}*" in today's schedule. Try \`swap 1 os\`.`
      );
      return;
    }
    const newSubjectKey = findSubjectKeyByQuery(cmd.subjectQuery);
    if (!newSubjectKey) {
      await sendTelegramText(
        env,
        chatId,
        `❓ Unknown subject "*${cmd.subjectQuery}*". Try \`os\`, \`dbms\`, \`cn\`, \`bc\`, \`ic\`, \`eikt\`, \`mp\`.`
      );
      return;
    }

    const finalKey = newSubjectKey === period.subjectKey ? null : newSubjectKey;
    await setSubjectOverride(env.DB, accountId, today, period.index, finalKey, 'present');
    const { text, inlineMarkup } = await buildTodayPayload(env.DB, accountId, labGroup, today);
    await sendTelegramText(
      env,
      chatId,
      `⇄ Updated class to *${SUBJECT_MAP[newSubjectKey].short}*\n\n${text}`,
      inlineMarkup
    );
    return;
  }

  if (cmd.type === 'mark') {
    if (periods.length === 0) {
      await sendTelegramText(env, chatId, `📅 *${today}* is Sunday — no classes to mark.`);
      return;
    }
    const period = findPeriodByTarget(periods, cmd.target);
    if (!period) {
      await sendTelegramText(
        env,
        chatId,
        `❓ Could not find "*${cmd.target}*" in today's schedule.\nTap *today* to use the subject buttons.`
      );
      return;
    }
    await upsertRecord(env.DB, accountId, today, period.index, cmd.status).run();
    const { text, inlineMarkup } = await buildTodayPayload(env.DB, accountId, labGroup, today);
    await sendTelegramText(env, chatId, text, inlineMarkup);
    return;
  }

  await sendTelegramText(
    env,
    chatId,
    `❓ Didn't understand "*${cmd.raw}*".\n\n${formatHelpMessage(labGroup)}`
  );
};

const handleAttendanceSync = async (req: Request, env: Env): Promise<Response> => {
  if (req.method === 'GET') {
    const url = new URL(req.url);
    const phone = normalizeAccountId(url.searchParams.get('phone') || '');
    if (!phone) {
      return Response.json(
        { error: 'Valid phone or Telegram sync ID (tg:...) required' },
        { status: 400 }
      );
    }

    const student = await env.DB
      .prepare(`SELECT phone, name, reg_number, lab_group FROM students WHERE phone = ?`)
      .bind(phone)
      .first<StudentRow>();

    if (!student) {
      return Response.json({ student: null, records: {}, overrides: {} });
    }

    const rows = await loadAllRecords(env.DB, phone);
    const records: Record<string, string> = {};
    const overrides: Record<string, string> = {};
    rows.forEach((row) => {
      const dateStr = formatDbDate(row.attendance_date);
      const key = `${dateStr}_period_${row.period_index}_${student.lab_group}`;
      records[key] = row.status;
      if (row.subject_key) {
        overrides[key] = row.subject_key;
      }
    });

    return Response.json({
      student: {
        phone: student.phone,
        name: student.name,
        regNumber: student.reg_number,
        labGroup: student.lab_group,
      },
      records,
      overrides,
    });
  }

  if (req.method === 'PUT') {
    const body = (await req.json().catch(() => null)) as any;
    const phone = normalizeAccountId(body?.phone || '');
    if (!phone) {
      return Response.json(
        { error: 'Valid phone or Telegram sync ID (tg:...) required' },
        { status: 400 }
      );
    }

    const name = String(body?.name || '').trim().slice(0, 80);
    const regNumber = String(body?.regNumber || '').trim().toUpperCase().slice(0, 30);
    const labGroup = LAB_GROUPS.includes(body?.labGroup) ? body.labGroup : 'GR1';

    await env.DB
      .prepare(
        `INSERT INTO students (phone, name, reg_number, lab_group, updated_at)
         VALUES (?, ?, ?, ?, datetime('now'))
         ON CONFLICT (phone) DO UPDATE SET
           name = excluded.name,
           reg_number = excluded.reg_number,
           lab_group = excluded.lab_group,
           updated_at = datetime('now')`
      )
      .bind(phone, name, regNumber, labGroup)
      .run();

    return Response.json({
      student: { phone, name, regNumber, labGroup },
    });
  }

  if (req.method === 'POST') {
    const body = (await req.json().catch(() => null)) as any;
    const phone = normalizeAccountId(body?.phone || '');
    const action = String(body?.action || '');
    if (!phone) {
      return Response.json(
        { error: 'Valid phone or Telegram sync ID (tg:...) required' },
        { status: 400 }
      );
    }

    const labGroup = LAB_GROUPS.includes(body?.labGroup) ? body.labGroup : 'GR1';
    await ensureStudent(env.DB, phone, '', labGroup);

    if (action === 'mark') {
      const dateStr = String(body?.date || '');
      const periodIndex = Number(body?.periodIndex);
      const status = body?.status;
      const subjectKey =
        typeof body?.subjectKey === 'string' && SUBJECT_MAP[body.subjectKey]
          ? body.subjectKey
          : null;

      if (!isValidDate(dateStr) || !Number.isInteger(periodIndex) || periodIndex < 0) {
        return Response.json({ error: 'Invalid date or periodIndex' }, { status: 400 });
      }

      if (status === null) {
        await env.DB
          .prepare(
            `DELETE FROM attendance_records
             WHERE phone = ? AND attendance_date = ? AND period_index = ?`
          )
          .bind(phone, dateStr, periodIndex)
          .run();
      } else if (VALID_STATUSES.has(status)) {
        await upsertRecord(env.DB, phone, dateStr, periodIndex, status, subjectKey).run();
      } else {
        return Response.json({ error: 'Invalid status' }, { status: 400 });
      }

      return Response.json({ ok: true });
    }

    if (action === 'swap') {
      const dateStr = String(body?.date || '');
      const periodIndex = Number(body?.periodIndex);
      const subjectKey =
        typeof body?.subjectKey === 'string' && SUBJECT_MAP[body.subjectKey]
          ? body.subjectKey
          : null;
      const fallbackStatus: AttendanceStatus = VALID_STATUSES.has(body?.status)
        ? body.status
        : 'present';

      if (!isValidDate(dateStr) || !Number.isInteger(periodIndex) || periodIndex < 0) {
        return Response.json({ error: 'Invalid date or periodIndex' }, { status: 400 });
      }

      await setSubjectOverride(env.DB, phone, dateStr, periodIndex, subjectKey, fallbackStatus);
      return Response.json({ ok: true });
    }

    if (action === 'batch') {
      const dateStr = String(body?.date || '');
      const periodIndices = Array.isArray(body?.periodIndices) ? body.periodIndices : [];
      const status = body?.status;
      if (!isValidDate(dateStr) || !VALID_STATUSES.has(status)) {
        return Response.json({ error: 'Invalid date or status' }, { status: 400 });
      }

      const stmts = periodIndices
        .map(Number)
        .filter((idx: number) => Number.isInteger(idx) && idx >= 0)
        .map((idx: number) => upsertRecord(env.DB, phone, dateStr, idx, status));

      if (stmts.length > 0) {
        await env.DB.batch(stmts);
      }
      return Response.json({ ok: true });
    }

    if (action === 'clear') {
      const dateStr = String(body?.date || '');
      if (!isValidDate(dateStr)) {
        return Response.json({ error: 'Invalid date' }, { status: 400 });
      }
      await env.DB
        .prepare(`DELETE FROM attendance_records WHERE phone = ? AND attendance_date = ?`)
        .bind(phone, dateStr)
        .run();
      return Response.json({ ok: true });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  }

  return new Response('Method not allowed', { status: 405 });
};

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    if (url.pathname === '/api/attendance') {
      return handleAttendanceSync(req, env);
    }

    if (url.pathname === '/api/telegram/webhook') {
      if (req.method === 'GET') {
        return Response.json({ ok: true, bot: 'cvrp-cse4-telegram', runtime: 'cloudflare' });
      }
      if (req.method !== 'POST') {
        return new Response('Method not allowed', { status: 405 });
      }

      if (env.TELEGRAM_WEBHOOK_SECRET) {
        const headerSecret = req.headers.get('x-telegram-bot-api-secret-token');
        if (headerSecret !== env.TELEGRAM_WEBHOOK_SECRET) {
          return new Response('Unauthorized', { status: 401 });
        }
      }

      const update = (await req.json().catch(() => null)) as any;
      if (!update) {
        return new Response('Invalid JSON', { status: 400 });
      }

      try {
        if (update.callback_query) {
          await handleCallbackQuery(env, update.callback_query);
        } else if (update.message?.chat?.id && typeof update.message?.text === 'string') {
          const chatId = update.message.chat.id;
          const accountId = `tg:${chatId}`;
          const firstName = String(update.message.from?.first_name || '').trim().slice(0, 60);
          await handleTelegramMessage(env, chatId, accountId, firstName, update.message.text);
        }
      } catch (err) {
        console.error('Telegram webhook error:', err);
      }

      return new Response('OK', { status: 200 });
    }

    return env.ASSETS.fetch(req);
  },
};
