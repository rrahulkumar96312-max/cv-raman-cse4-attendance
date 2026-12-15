import { SUBJECTS, WEEKLY_TIMETABLE, LAB_GROUPS } from '../../../src/data/timetableData.js';
import {
  calculatePercentage,
  getLabForGroup,
  getRequiredCatchup,
  getSafeBunks,
} from '../../../src/utils/attendanceUtils.js';

export type AttendanceStatus = 'present' | 'absent' | 'holiday';

export type AttendanceRecordRow = {
  attendance_date: string | Date;
  period_index: number;
  status: AttendanceStatus;
  subject_key?: string | null;
};

export type AcademicPeriod = {
  index: number;
  time: string;
  subjectKey: string;
  short: string;
  name: string;
  faculty: string;
  room: string;
  weight: number;
  isLab: boolean;
};

export type ParsedCommand =
  | { type: 'help' }
  | { type: 'today' }
  | { type: 'status' }
  | { type: 'clear' }
  | { type: 'all'; status: 'present' | 'absent' }
  | { type: 'mark'; status: AttendanceStatus; target: string }
  | { type: 'group'; group: 'GR1' | 'GR2' | 'GR3' }
  | { type: 'name'; name: string }
  | { type: 'swap'; target: string; subjectQuery: string }
  | { type: 'unknown'; raw: string };

/** Normalize phone numbers to digits only (matches Meta WhatsApp `from` format). */
export const normalizePhone = (input: string): string => {
  return String(input || '').replace(/\D/g, '');
};

/** Normalize an account ID: supports Telegram `tg:<digits>` or phone digits. */
export const normalizeAccountId = (input: string): string => {
  const raw = String(input || '').trim().toLowerCase();
  if (raw.startsWith('tg:')) {
    const digits = raw.slice(3).replace(/\D/g, '');
    return digits.length >= 5 ? `tg:${digits}` : '';
  }
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 10 ? digits : '';
};

/** Normalize a Postgres DATE value into `YYYY-MM-DD`. */
export const formatDbDate = (value: string | Date): string => {
  if (typeof value === 'string') return value.slice(0, 10);
  const y = value.getUTCFullYear();
  const m = String(value.getUTCMonth() + 1).padStart(2, '0');
  const d = String(value.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

/** Current date string (`YYYY-MM-DD`) in IST (`Asia/Kolkata`). */
export const getTodayIST = (now: Date = new Date()): string => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
};

/** Get day code (`SUN`..`SAT`) for a `YYYY-MM-DD` date string. */
export const getDayCodeForDateStr = (dateStr: string): string => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][dt.getUTCDay()];
};

/** Return markable academic periods for a given date string and lab group. */
export const getAcademicPeriods = (dateStr: string, labGroup: string): AcademicPeriod[] => {
  const dayCode = getDayCodeForDateStr(dateStr);
  const dayData = WEEKLY_TIMETABLE[dayCode];
  if (!dayData) return [];

  const result: AcademicPeriod[] = [];
  dayData.periods.forEach((period: any, index: number) => {
    if (period.type !== 'theory' && period.type !== 'lab_split') return;
    const isLab = period.type === 'lab_split';
    const lab = isLab ? getLabForGroup(period, labGroup) : null;
    const subjectKey = isLab ? lab.subjectKey : period.subjectKey;
    const subject = (SUBJECTS as Record<string, any>)[subjectKey];
    if (!subject) return;

    result.push({
      index,
      time: period.time,
      subjectKey,
      short: subject.short,
      name: subject.name,
      faculty: isLab ? lab.faculty : period.faculty,
      room: isLab ? lab.room : period.room,
      weight: period.durationHours || (isLab ? 2 : 1),
      isLab,
    });
  });

  return result;
};

/** Parse a WhatsApp text message into a structured attendance command. */
export const parseWhatsAppCommand = (text: string): ParsedCommand => {
  const cleaned = String(text || '').trim().replace(/\s+/g, ' ');
  const lower = cleaned.toLowerCase();

  if (!lower || ['help', 'hi', 'hello', 'hey', 'menu', 'start', '?'].includes(lower)) {
    return { type: 'help' };
  }
  if (['today', 'classes', 'schedule', 'list'].includes(lower)) {
    return { type: 'today' };
  }
  if (['status', 'stats', 'report', '%', 'percent', 'attendance'].includes(lower)) {
    return { type: 'status' };
  }
  if (['clear', 'reset', 'undo'].includes(lower)) {
    return { type: 'clear' };
  }
  if (['all p', 'all present', 'present all'].includes(lower)) {
    return { type: 'all', status: 'present' };
  }
  if (['all a', 'all absent', 'absent all'].includes(lower)) {
    return { type: 'all', status: 'absent' };
  }

  const groupMatch = lower.match(/^(?:group|grp|batch)?\s*(gr\s*[123])$/);
  if (groupMatch) {
    const g = groupMatch[1].replace(/\s+/g, '').toUpperCase() as 'GR1' | 'GR2' | 'GR3';
    if (LAB_GROUPS.includes(g)) return { type: 'group', group: g };
  }

  const nameMatch = cleaned.match(/^name\s+(.{2,60})$/i);
  if (nameMatch) {
    return { type: 'name', name: nameMatch[1].trim() };
  }

  // Subject override commands: "swap 1 os", "change sub2 dbms", "proxy 1 cn", "sub1 = os"
  const eqMatch = lower.match(/^((?:sub|subject|class|period)?\s*\d+)\s*=\s*(.+)$/);
  if (eqMatch) {
    return { type: 'swap', target: eqMatch[1].trim(), subjectQuery: eqMatch[2].trim() };
  }
  const swapMatch = lower.match(/^(?:swap|change|proxy|replace)\s+(\S+)\s+(?:to|with|as\s+)?(.+)$/);
  if (swapMatch) {
    return { type: 'swap', target: swapMatch[1].trim(), subjectQuery: swapMatch[2].trim() };
  }

  const markMatch = lower.match(/^(?:mark\s+)?(p|present|a|absent|off|holiday|noclass)\s+(.+)$/);
  if (markMatch) {
    const verb = markMatch[1];
    const target = markMatch[2].trim();
    const status: AttendanceStatus =
      verb === 'p' || verb === 'present'
        ? 'present'
        : verb === 'a' || verb === 'absent'
        ? 'absent'
        : 'holiday';
    return { type: 'mark', status, target };
  }

  return { type: 'unknown', raw: cleaned };
};

/** Match a period from a user target like `"1"`, `"os"`, `"os lab"`, `"network"`, `"mp"`. */
export const findPeriodByTarget = (
  periods: AcademicPeriod[],
  target: string
): AcademicPeriod | null => {
  const q = target.toLowerCase().replace(/\s+/g, ' ').trim();

  // 1-based class index (e.g. "1", "sub1", "sub 1", "class 2", "period 3")
  const indexMatch = q.match(/^(?:sub|subject|class|period)?\s*(\d+)$/);
  if (indexMatch) {
    const pos = Number(indexMatch[1]) - 1;
    return periods[pos] || null;
  }

  // Exact short match (e.g. "os", "dbms", "cn", "bc", "ic", "eikt", "mp", "os lab")
  const exactShort = periods.find((p) => p.short.toLowerCase() === q);
  if (exactShort) return exactShort;

  // Common lab aliases
  const normalizedAlias = q
    .replace('n/w', 'cn')
    .replace('network lab', 'cn lab')
    .replace('networks lab', 'cn lab')
    .replace('minor project', 'mp');
  const aliasMatch = periods.find((p) => p.short.toLowerCase() === normalizedAlias);
  if (aliasMatch) return aliasMatch;

  // Partial name or short match
  const partial = periods.find(
    (p) =>
      p.short.toLowerCase().includes(normalizedAlias) ||
      p.name.toLowerCase().includes(normalizedAlias)
  );
  return partial || null;
};

/** Resolve any subject query (e.g. "os", "dbms lab", "n/w", "mp") to a SUBJECTS key. */
export const findSubjectKeyByQuery = (query: string): string | null => {
  const q = String(query || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace('n/w', 'cn')
    .replace('network lab', 'cn lab')
    .replace('networks lab', 'cn lab')
    .replace('minor project', 'mp');

  if (!q) return null;

  const entries = Object.entries(SUBJECTS as Record<string, any>);
  const exact = entries.find(([, s]) => s.short.toLowerCase() === q);
  if (exact) return exact[0];

  const partial = entries.find(
    ([, s]) => s.short.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)
  );
  return partial ? partial[0] : null;
};

const statusIcon = (status?: AttendanceStatus): string => {
  if (status === 'present') return '✅ P';
  if (status === 'absent') return '❌ A';
  if (status === 'holiday') return '⚪ Off';
  return '⬜ —';
};

export const formatHelpMessage = (labGroup: string): string =>
  [
    `*CVRP CSE 4th Sem Attendance (${labGroup})*`,
    '',
    'Send any command:',
    '• *today* — See today’s classes + buttons',
    '• *status* — Overall & subject %',
    '• *mark present sub1* — Mark class 1 Present',
    '• *mark absent os* — Mark OS Absent',
    '• *p os* / *a dbms* / *off cn* — Short form',
    '• *all p* / *all a* — Mark whole day',
    '• *clear* — Clear today’s marks',
    '• *gr1* / *gr2* / *gr3* — Change lab group',
    '• *name Rahul* — Save your name',
  ].join('\n');

export const formatTodayMessage = (
  dateStr: string,
  labGroup: string,
  periods: AcademicPeriod[],
  statusByIndex: Record<number, AttendanceStatus>,
  overrideByIndex: Record<number, string> = {}
): string => {
  const dayCode = getDayCodeForDateStr(dateStr);
  if (dayCode === 'SUN' || periods.length === 0) {
    return `📅 *${dateStr} (Sunday)*\nNo classes scheduled today. Enjoy your holiday!`;
  }

  const lines = periods.map((p, i) => {
    const overrideKey = overrideByIndex[p.index];
    const overrideSubj = overrideKey ? (SUBJECTS as Record<string, any>)[overrideKey] : null;
    const displayShort = overrideSubj ? overrideSubj.short : p.short;
    const swapNote = overrideSubj && overrideKey !== p.subjectKey ? ` _(was ${p.short})_` : '';
    return `${i + 1}. *${displayShort}*${p.weight > 1 ? ` (${p.weight}h)` : ''}${swapNote} • ${
      p.time
    }\n    ${statusIcon(statusByIndex[p.index])} (${p.room})`;
  });

  return [
    `📅 *${dayCode} ${dateStr} (${labGroup})*`,
    '',
    ...lines,
    '',
    'Tap *⇄ Subject* to change teacher/subject, or *P / A / Off*',
  ].join('\n');
};

export const formatStatusMessage = (
  labGroup: string,
  rows: AttendanceRecordRow[]
): string => {
  const stats: Record<string, { attended: number; total: number }> = {};
  Object.keys(SUBJECTS).forEach((k) => {
    stats[k] = { attended: 0, total: 0 };
  });

  rows.forEach((row) => {
    if (row.status !== 'present' && row.status !== 'absent') return;
    const dateStr = formatDbDate(row.attendance_date);
    const periods = getAcademicPeriods(dateStr, labGroup);
    const match = periods.find((p) => p.index === Number(row.period_index));
    if (!match) return;

    const targetKey =
      row.subject_key && (SUBJECTS as Record<string, any>)[row.subject_key]
        ? row.subject_key
        : match.subjectKey;

    stats[targetKey].total += match.weight;
    if (row.status === 'present') {
      stats[targetKey].attended += match.weight;
    }
  });

  let totalAttended = 0;
  let totalConducted = 0;
  const lines: string[] = [];

  Object.entries(SUBJECTS).forEach(([key, subj]: [string, any]) => {
    const s = stats[key];
    totalAttended += s.attended;
    totalConducted += s.total;
    if (s.total > 0) {
      const pct = calculatePercentage(s.attended, s.total);
      const semInfo = subj.totalHours ? ` / ${subj.totalHours}h` : '';
      lines.push(`• *${subj.short}*: ${pct}% (${s.attended}/${s.total}${semInfo})`);
    }
  });

  if (totalConducted === 0) {
    return `📊 *Attendance Status (${labGroup})*\nNo classes marked yet.\nSend *today* or *all p* to start!`;
  }

  const overall = calculatePercentage(totalAttended, totalConducted);
  const bunks = getSafeBunks(totalAttended, totalConducted, 75);
  const catchup = getRequiredCatchup(totalAttended, totalConducted, 75);
  const advice =
    overall >= 75
      ? bunks > 0
        ? `✅ Safe — can miss ${bunks} more hr${bunks > 1 ? 's' : ''}`
        : '⚠️ Right on 75%'
      : `⚠️ Low — attend next ${catchup} hr${catchup > 1 ? 's' : ''} for 75%`;

  return [
    `📊 *Attendance Status (${labGroup})*`,
    `Overall: *${overall}%* (${totalAttended}/${totalConducted} hrs)`,
    advice,
    '',
    ...lines,
  ].join('\n');
};
