import React, { useState } from 'react';
import { Printer } from 'lucide-react';
import {
  SUBJECTS,
  COLLEGE_INFO,
  TIME_SLOTS,
  WEEKLY_TIMETABLE,
} from '../data/timetableData';
import { getLabForGroup } from '../utils/attendanceUtils';

const DAY_COLORS = {
  MON: 'text-emerald-400',
  TUE: 'text-sky-400',
  WED: 'text-amber-400',
  THU: 'text-indigo-400',
  FRI: 'text-teal-400',
  SAT: 'text-orange-400',
};

export const TimetableView = ({ userGroup }) => {
  const [viewMode, setViewMode] = useState('combined'); // 'combined' | 'personal'

  const days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

  return (
    <div className="space-y-6">
      {/* View Header & Action Bar */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-sky-500/10 text-sky-400 border border-sky-500/20">
                Official Routine
              </span>
              <span className="text-xs text-zinc-400 font-mono">
                Room {COLLEGE_INFO.defaultRoom}
              </span>
              <span className="text-xs text-zinc-500 font-mono">
                W.E.F. {COLLEGE_INFO.wef}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-100 mt-1">
              {COLLEGE_INFO.semester} Master Timetable
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              {COLLEGE_INFO.department} • {COLLEGE_INFO.name}, {COLLEGE_INFO.city}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* View Mode Toggle */}
            <div className="flex items-center bg-zinc-950 p-1 rounded-xl border border-zinc-800">
              <button
                onClick={() => setViewMode('combined')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'combined'
                    ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Official Master View
              </button>
              <button
                onClick={() => setViewMode('personal')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'personal'
                    ? 'bg-emerald-500 text-zinc-950 shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                My Group ({userGroup})
              </button>
            </div>

            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium border border-zinc-700 transition-all cursor-pointer"
              title="Print timetable"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Print</span>
            </button>
          </div>
        </div>
      </div>

      {/* Official Timetable Table (Data-driven from WEEKLY_TIMETABLE) */}
      <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[960px]">
            <thead>
              <tr className="bg-zinc-950/90 border-b border-zinc-800 text-zinc-400 font-mono text-[11px] uppercase tracking-wider">
                <th className="py-3.5 px-4 w-20 border-r border-zinc-800 text-center font-bold text-zinc-200">
                  Day
                </th>
                {TIME_SLOTS.map((slot, idx) => (
                  <th
                    key={slot.id}
                    className={`py-3.5 px-2.5 text-center ${
                      idx < TIME_SLOTS.length - 1 ? 'border-r border-zinc-800' : ''
                    } ${slot.isBreak ? 'w-16 bg-zinc-900/60 font-semibold' : ''}`}
                  >
                    {slot.label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-zinc-800/80">
              {days.map((dayCode) => {
                const dayData = WEEKLY_TIMETABLE[dayCode];
                if (!dayData) return null;

                return (
                  <tr key={dayCode} className="hover:bg-zinc-800/20 transition-colors">
                    <td
                      className={`py-4 px-4 font-bold text-center border-r border-zinc-800 font-mono ${
                        DAY_COLORS[dayCode] || 'text-zinc-200'
                      }`}
                    >
                      {dayCode}
                    </td>

                    {dayData.periods.map((period, idx) => {
                      const colSpan = period.durationHours || 1;
                      const isLast = idx === dayData.periods.length - 1;
                      const borderClass = isLast ? '' : 'border-r border-zinc-800';

                      if (period.type === 'break') {
                        return (
                          <td
                            key={`${dayCode}-${idx}`}
                            colSpan={colSpan}
                            className={`py-3 px-1 text-center bg-zinc-950/40 font-mono text-[10px] text-zinc-500 tracking-wider ${borderClass}`}
                          >
                            {period.title || 'BREAK'}
                          </td>
                        );
                      }

                      if (period.type === 'special' || period.type === 'study') {
                        return (
                          <td
                            key={`${dayCode}-${idx}`}
                            colSpan={colSpan}
                            className={`py-3 px-2.5 text-center ${borderClass}`}
                          >
                            <div className="bg-zinc-950/70 border border-zinc-800 rounded-lg p-2">
                              <div className="font-semibold text-amber-300 text-[11px]">
                                {period.title}
                                {period.faculty ? ` (${period.faculty})` : ''}
                              </div>
                              <div className="text-[10px] text-zinc-400 font-mono mt-0.5">
                                {period.room || COLLEGE_INFO.defaultRoom}
                              </div>
                            </div>
                          </td>
                        );
                      }

                      if (period.type === 'lab_split') {
                        if (viewMode === 'personal') {
                          const myLab = getLabForGroup(period, userGroup);
                          const subj = SUBJECTS[myLab.subjectKey];
                          return (
                            <td
                              key={`${dayCode}-${idx}`}
                              colSpan={colSpan}
                              className={`py-3 px-2.5 ${borderClass}`}
                            >
                              <div
                                className={`border rounded-lg p-2.5 text-center bg-zinc-950/60 ${
                                  subj?.badgeColor || 'border-cyan-500/40 text-cyan-300'
                                }`}
                              >
                                <div className="font-bold">
                                  {myLab.name} ({userGroup})
                                </div>
                                <div className="text-[10px] text-zinc-400 font-mono mt-0.5">
                                  ({myLab.faculty}) • {myLab.room}
                                </div>
                              </div>
                            </td>
                          );
                        }

                        const entries = [
                          { label: 'GR1', data: period.gr1 },
                          { label: 'GR2', data: period.gr2 },
                          { label: 'GR3', data: period.gr3 },
                        ].filter((e) => Boolean(e.data));

                        return (
                          <td
                            key={`${dayCode}-${idx}`}
                            colSpan={colSpan}
                            className={`py-2.5 px-2.5 ${borderClass}`}
                          >
                            <div className="bg-zinc-950/60 border border-zinc-800 rounded-lg p-2 text-center space-y-1">
                              {entries.map((entry, eIdx) => {
                                const subj = SUBJECTS[entry.data.subjectKey];
                                return (
                                  <div
                                    key={entry.label}
                                    className={`text-[10.5px] font-medium ${
                                      eIdx > 0 ? 'border-t border-zinc-800/80 pt-1' : ''
                                    } ${subj?.color?.split(' ').pop() || 'text-zinc-300'}`}
                                  >
                                    {entry.data.name} {entry.label} ({entry.data.faculty}) - {entry.data.room}
                                  </div>
                                );
                              })}
                            </div>
                          </td>
                        );
                      }

                      // Theory / Minor Project block
                      const subj = SUBJECTS[period.subjectKey];
                      const displayName =
                        period.durationHours > 1 && subj?.name
                          ? subj.name.toUpperCase()
                          : subj?.short || period.subjectKey;

                      return (
                        <td
                          key={`${dayCode}-${idx}`}
                          colSpan={colSpan}
                          className={`py-3 px-2.5 ${borderClass}`}
                        >
                          <div
                            className={`border rounded-lg p-2.5 text-center bg-zinc-950/40 ${
                              subj?.badgeColor || 'border-zinc-700 text-zinc-200'
                            }`}
                          >
                            <div className="font-bold text-zinc-100">
                              {displayName} ({period.faculty})
                            </div>
                            <div className="text-[10px] text-zinc-400 font-mono mt-0.5">
                              {period.room}
                            </div>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Legend Footer */}
        <div className="bg-zinc-950 p-4 border-t border-zinc-800 flex items-center justify-between flex-wrap gap-4 text-xs text-zinc-400 font-mono">
          <div className="flex items-center gap-4 flex-wrap">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Theory / Project ({COLLEGE_INFO.defaultRoom})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-500"></span> Practical Labs (ACL / CCL)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span> Class Test / NPTEL / Technical Ability
            </span>
          </div>
          <span className="text-zinc-500">
            Signatures: HOD • CVRP TT Coordinator • PRINCIPAL (Approved {COLLEGE_INFO.approvedDate})
          </span>
        </div>
      </div>
    </div>
  );
};
