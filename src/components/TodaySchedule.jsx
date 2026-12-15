import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Minus,
  RotateCcw,
  Calendar as CalendarIcon,
  Share2,
  ArrowLeftRight,
} from 'lucide-react';
import { SUBJECTS, WEEKLY_TIMETABLE } from '../data/timetableData';
import {
  getLabForGroup,
  getSafeBunks,
  getRequiredCatchup,
} from '../utils/attendanceUtils';
import { formatDateKey, getDayCodeForDate } from '../utils/calendarUtils';

const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const getWeekMonday = (date) => {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay(); // 0=Sun, 1=Mon...
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
};

export const TodaySchedule = ({
  selectedDate,
  setSelectedDate,
  todayKey,
  userGroup,
  attendanceRecords,
  subjectOverrides = {},
  onMarkPeriod,
  onSwapSubject,
  onMarkAllDay,
  onClearDay,
  totalAttended,
  totalConducted,
  overallPercent,
  statusMeta,
}) => {
  const [editingSlotKey, setEditingSlotKey] = useState(null);

  const dateStr = formatDateKey(selectedDate);
  const dayCode = getDayCodeForDate(selectedDate);
  const isToday = dateStr === todayKey;
  const isSunday = dayCode === 'SUN';
  const dayData = WEEKLY_TIMETABLE[dayCode];

  const weekMonday = getWeekMonday(selectedDate);
  const weekDays = SHORT_DAYS.map((label, i) => {
    const d = new Date(weekMonday);
    d.setDate(weekMonday.getDate() + i);
    const key = formatDateKey(d);
    const code = getDayCodeForDate(d);
    const periods = WEEKLY_TIMETABLE[code]?.periods || [];
    const academicIndices = periods
      .map((p, idx) => (p.type === 'theory' || p.type === 'lab_split' ? idx : -1))
      .filter((idx) => idx !== -1);
    const statuses = academicIndices.map(
      (idx) => attendanceRecords[`${key}_period_${idx}_${userGroup}`]
    );
    const markedCount = statuses.filter(Boolean).length;
    const hasAbsent = statuses.includes('absent');
    const allMarkedPresent =
      academicIndices.length > 0 &&
      statuses.every((s) => s === 'present' || s === 'holiday') &&
      statuses.includes('present');

    return { label, date: d, key, markedCount, hasAbsent, allMarkedPresent };
  });

  const shiftDate = (days) => {
    const next = new Date(selectedDate);
    next.setDate(selectedDate.getDate() + days);
    setSelectedDate(next);
  };

  const formattedDate = selectedDate.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const safeBunks = getSafeBunks(totalAttended, totalConducted, 75);
  const catchup = getRequiredCatchup(totalAttended, totalConducted, 75);

  // Count how many periods are marked on the selected date
  const academicPeriods = dayData
    ? dayData.periods
        .map((p, idx) => ({ period: p, idx }))
        .filter(({ period }) => period.type === 'theory' || period.type === 'lab_split')
    : [];
  const hasAnyMarkToday = academicPeriods.some(
    ({ idx }) => Boolean(attendanceRecords[`${dateStr}_period_${idx}_${userGroup}`])
  );

  // Build ready-to-send WhatsApp summary URL
  const handleShareWhatsApp = () => {
    const lines = academicPeriods.map(({ period, idx }) => {
      const isLab = period.type === 'lab_split';
      const weight = period.durationHours || (isLab ? 2 : 1);
      const selectedLab = isLab ? getLabForGroup(period, userGroup) : null;
      const defaultKey = isLab ? selectedLab.subjectKey : period.subjectKey;
      const key = `${dateStr}_period_${idx}_${userGroup}`;
      const overrideKey = subjectOverrides[key];
      const subjectKey = overrideKey && SUBJECTS[overrideKey] ? overrideKey : defaultKey;
      const short = SUBJECTS[subjectKey]?.short || subjectKey;
      const st = attendanceRecords[key];
      const badge =
        st === 'present'
          ? '✅ P'
          : st === 'absent'
          ? '❌ A'
          : st === 'holiday'
          ? '⚪ Off'
          : '⬜ —';
      return `• ${short}${weight > 1 ? ` (${weight}h)` : ''}: ${badge}`;
    });

    const msg = [
      `*CVRP CSE 4th Sem (${userGroup})* — ${formattedDate}`,
      ...lines,
      '',
      `Overall: *${overallPercent}%* (${totalAttended}/${totalConducted} hrs)`,
      window.location.origin,
    ].join('\n');

    const url = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-4">
      {/* Compact Overall Attendance Summary */}
      <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
              Overall Attendance ({userGroup})
            </div>
            <div className="flex items-baseline gap-2.5 mt-1">
              <span className={`text-3xl sm:text-4xl font-bold font-mono tracking-tight ${statusMeta.color}`}>
                {overallPercent}%
              </span>
              <span className="text-xs text-zinc-400 font-mono">
                {totalAttended} / {totalConducted} hrs
              </span>
            </div>
          </div>

          <div className="text-right">
            <span
              className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold border ${statusMeta.bg} ${statusMeta.border} ${statusMeta.color}`}
            >
              {totalConducted === 0
                ? 'Start marking'
                : overallPercent >= 75
                ? safeBunks > 0
                  ? `Can miss ${safeBunks}`
                  : 'On 75%'
                : `Need ${catchup} more`}
            </span>
            <div className="text-[11px] text-zinc-500 mt-1">Target: 75%</div>
          </div>
        </div>

        {/* Slim Progress Bar */}
        <div className="mt-3 h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-300 rounded-full ${statusMeta.barColor}`}
            style={{ width: `${Math.min(100, overallPercent)}%` }}
          />
        </div>
      </div>

      {/* Date Switcher + Current Week Strip */}
      <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-3 sm:p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => shiftDate(-1)}
            className="p-2 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-300 hover:text-zinc-100 hover:bg-zinc-800 transition-colors cursor-pointer"
            aria-label="Previous day"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2">
            <span className="text-sm sm:text-base font-semibold text-zinc-100">
              {formattedDate}
            </span>
            {isToday ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                Today
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setSelectedDate(new Date())}
                className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-sky-500/15 text-sky-400 border border-sky-500/30 hover:bg-sky-500/25 cursor-pointer"
              >
                Jump Today
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => shiftDate(1)}
            className="p-2 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-300 hover:text-zinc-100 hover:bg-zinc-800 transition-colors cursor-pointer"
            aria-label="Next day"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Mon - Sat Quick Pills */}
        <div className="grid grid-cols-6 gap-1.5">
          {weekDays.map((wd) => {
            const isSelected = wd.key === dateStr;
            const isWdToday = wd.key === todayKey;
            return (
              <button
                key={wd.key}
                type="button"
                onClick={() => setSelectedDate(wd.date)}
                className={`flex flex-col items-center py-2 rounded-xl border text-center transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-zinc-100 text-zinc-950 border-zinc-100 font-bold'
                    : isWdToday
                    ? 'bg-zinc-950 text-emerald-400 border-emerald-500/40'
                    : 'bg-zinc-950/60 text-zinc-400 border-zinc-800/80 hover:text-zinc-200'
                }`}
              >
                <span className="text-[10px] font-mono uppercase">{wd.label}</span>
                <span className="text-xs font-mono font-semibold mt-0.5">
                  {wd.date.getDate()}
                </span>
                <span
                  className={`w-1.5 h-1.5 rounded-full mt-1 ${
                    wd.markedCount === 0
                      ? 'bg-transparent'
                      : wd.hasAbsent
                      ? 'bg-rose-400'
                      : wd.allMarkedPresent
                      ? 'bg-emerald-400'
                      : 'bg-amber-400'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Actions for the Day */}
      {!isSunday && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-zinc-400 font-mono">
            {dayData?.fullDay} • {academicPeriods.length} classes
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/10 hover:bg-emerald-500 text-emerald-400 hover:text-zinc-950 border border-emerald-500/30 transition-all cursor-pointer"
              title="Share today's attendance on WhatsApp"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={() => onMarkAllDay(dateStr, dayCode, 'present')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500 text-emerald-400 hover:text-zinc-950 border border-emerald-500/30 transition-all cursor-pointer"
            >
              All Present
            </button>
            <button
              type="button"
              onClick={() => onMarkAllDay(dateStr, dayCode, 'absent')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-zinc-950 border border-rose-500/30 transition-all cursor-pointer"
            >
              All Absent
            </button>
            {hasAnyMarkToday && (
              <button
                type="button"
                onClick={() => onClearDay(dateStr, dayCode)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 bg-zinc-900 border border-zinc-800 transition-colors cursor-pointer"
                title="Clear marks for this day"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Sunday Empty State */}
      {isSunday ? (
        <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl py-12 px-4 text-center space-y-3">
          <CalendarIcon className="w-8 h-8 mx-auto text-zinc-600" />
          <div>
            <p className="font-semibold text-zinc-200">Sunday — Holiday</p>
            <p className="text-xs text-zinc-400 mt-1">No classes scheduled today.</p>
          </div>
          <button
            type="button"
            onClick={() => shiftDate(1)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-semibold hover:bg-emerald-400 transition-colors cursor-pointer"
          >
            Go to Monday
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        /* Class Rows */
        <div className="space-y-2.5">
          {dayData?.periods.map((period, idx) => {
            if (period.type === 'break') {
              return (
                <div
                  key={`break-${idx}`}
                  className="py-2 px-4 rounded-xl border border-dashed border-zinc-800/80 text-center text-[11px] font-mono text-zinc-500"
                >
                  {period.time} • Lunch Break
                </div>
              );
            }

            if (period.type === 'special' || period.type === 'study') {
              return (
                <div
                  key={`special-${idx}`}
                  className="py-2.5 px-4 rounded-xl bg-zinc-900/30 border border-zinc-800/70 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] text-zinc-500">{period.time}</span>
                    <span className="mx-2 text-zinc-700">•</span>
                    <span className="font-medium text-zinc-300">{period.title}</span>
                  </div>
                  <span className="text-[11px] font-mono text-zinc-500 shrink-0">
                    {period.faculty ? `${period.faculty} • ` : ''}
                    {period.room || 'RN-13'}
                  </span>
                </div>
              );
            }

            const isLab = period.type === 'lab_split';
            const weight = period.durationHours || (isLab ? 2 : 1);
            const selectedLab = isLab ? getLabForGroup(period, userGroup) : null;
            const defaultSubjectKey = isLab ? selectedLab.subjectKey : period.subjectKey;
            const recordKey = `${dateStr}_period_${idx}_${userGroup}`;
            const overrideKey = subjectOverrides[recordKey];
            const isSwapped = Boolean(overrideKey && overrideKey !== defaultSubjectKey && SUBJECTS[overrideKey]);
            const subjectKey = isSwapped ? overrideKey : defaultSubjectKey;
            const defaultShort = SUBJECTS[defaultSubjectKey]?.short || defaultSubjectKey;
            const faculty = isSwapped
              ? SUBJECTS[subjectKey]?.facultyShort || SUBJECTS[subjectKey]?.faculty
              : isLab
              ? selectedLab.faculty
              : period.faculty;
            const room = isLab ? selectedLab.room : period.room;
            const subject = SUBJECTS[subjectKey];

            const status = attendanceRecords[recordKey] || null;
            const isPicking = editingSlotKey === recordKey;

            return (
              <div
                key={recordKey}
                className={`p-3.5 sm:p-4 rounded-2xl border transition-all space-y-2.5 ${
                  status === 'present'
                    ? 'bg-emerald-950/20 border-emerald-500/40'
                    : status === 'absent'
                    ? 'bg-rose-950/20 border-rose-500/40'
                    : status === 'holiday'
                    ? 'bg-zinc-900/30 border-zinc-700/60 opacity-75'
                    : 'bg-zinc-900/60 border-zinc-800'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  {/* Class Info */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-mono text-zinc-400">
                        {period.time}
                      </span>
                      {weight > 1 && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                          {weight}h {isLab ? 'LAB' : 'PR'}
                        </span>
                      )}
                      {isSwapped && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          Substituted (was {defaultShort})
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 min-w-0">
                      <span className="text-sm sm:text-base font-semibold text-zinc-100 truncate">
                        {subject?.name || subjectKey}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingSlotKey(isPicking ? null : recordKey)}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono border transition-colors shrink-0 cursor-pointer ${
                          isPicking || isSwapped
                            ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                            : 'bg-zinc-950/80 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                        }`}
                        title="Another teacher took a different subject? Tap to change"
                      >
                        <ArrowLeftRight className="w-2.5 h-2.5" />
                        <span>{isPicking ? 'Close' : 'Swap'}</span>
                      </button>
                    </div>
                    <div className="text-[11px] text-zinc-400 font-mono truncate mt-0.5">
                      {faculty} • {room}
                    </div>
                  </div>

                  {/* Big Thumb-Friendly P / A / Off Buttons */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onMarkPeriod(recordKey, 'present')}
                      className={`w-10 h-10 sm:w-auto sm:px-3.5 rounded-xl flex items-center justify-center gap-1 text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                        status === 'present'
                          ? 'bg-emerald-500 text-zinc-950 shadow-sm'
                          : 'bg-zinc-800/80 text-zinc-300 border border-zinc-700 hover:border-emerald-500/50 hover:text-emerald-400'
                      }`}
                      title="Present (tap again to undo)"
                      aria-label={`Mark ${subject?.short || subjectKey} present`}
                    >
                      <Check className="w-4 h-4 stroke-[2.5]" />
                      <span className="hidden sm:inline">P</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onMarkPeriod(recordKey, 'absent')}
                      className={`w-10 h-10 sm:w-auto sm:px-3.5 rounded-xl flex items-center justify-center gap-1 text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                        status === 'absent'
                          ? 'bg-rose-500 text-zinc-950 shadow-sm'
                          : 'bg-zinc-800/80 text-zinc-300 border border-zinc-700 hover:border-rose-500/50 hover:text-rose-400'
                      }`}
                      title="Absent (tap again to undo)"
                      aria-label={`Mark ${subject?.short || subjectKey} absent`}
                    >
                      <X className="w-4 h-4 stroke-[2.5]" />
                      <span className="hidden sm:inline">A</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onMarkPeriod(recordKey, 'holiday')}
                      className={`w-9 h-10 rounded-xl flex items-center justify-center text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                        status === 'holiday'
                          ? 'bg-zinc-200 text-zinc-950 shadow-sm'
                          : 'bg-zinc-900 text-zinc-500 border border-zinc-800 hover:text-zinc-300'
                      }`}
                      title="No Class / Holiday (tap again to undo)"
                      aria-label={`Mark ${subject?.short || subjectKey} as no class`}
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Inline Subject Swap Picker */}
                {isPicking && (
                  <div className="pt-2.5 border-t border-zinc-800/80 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span>Which subject was actually taught?</span>
                      {isSwapped && (
                        <button
                          type="button"
                          onClick={() => {
                            onSwapSubject?.(recordKey, defaultSubjectKey, null);
                            setEditingSlotKey(null);
                          }}
                          className="text-amber-300 hover:text-amber-200 font-mono underline cursor-pointer"
                        >
                          Reset to {defaultShort}
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(SUBJECTS).map(([key, subj]) => {
                        const active = key === subjectKey;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              onSwapSubject?.(recordKey, defaultSubjectKey, key);
                              setEditingSlotKey(null);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-all cursor-pointer ${
                              active
                                ? 'bg-amber-500 text-zinc-950 border-amber-400'
                                : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-600'
                            }`}
                          >
                            {subj.short}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Minimal Hint */}
      <p className="text-center text-[11px] text-zinc-500 pt-1">
        Tap <strong className="text-zinc-400">✓</strong> Present,{' '}
        <strong className="text-zinc-400">✕</strong> Absent, or{' '}
        <strong className="text-zinc-400">–</strong> Off. Tap again to undo. Auto-saved on this device.
      </p>
    </div>
  );
};
