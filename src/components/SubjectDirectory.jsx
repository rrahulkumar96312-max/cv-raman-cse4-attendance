import React, { useState } from 'react';
import { User, MapPin, Phone } from 'lucide-react';
import { SUBJECTS, COLLEGE_INFO } from '../data/timetableData';
import {
  calculatePercentage,
  getStatusCategory,
  getSafeBunks,
  getRequiredCatchup,
} from '../utils/attendanceUtils';

export const SubjectDirectory = ({ subjectStats = {} }) => {
  const [filter, setFilter] = useState('ALL'); // 'ALL' | 'Theory' | 'Practical'

  const allEntries = Object.entries(SUBJECTS);
  const theoryCount = allEntries.filter(([, s]) => s.type === 'Theory').length;
  const practicalCount = allEntries.filter(([, s]) => s.type === 'Practical').length;

  const filtered = allEntries.filter(([, s]) =>
    filter === 'ALL' ? true : s.type === filter
  );

  return (
    <div className="space-y-4">
      {/* Compact Header & Filter Pills */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-zinc-100">
            Subjects ({allEntries.length})
          </h2>
          <p className="text-xs text-zinc-400">
            {COLLEGE_INFO.semester} • Live attendance & faculty details
          </p>
        </div>

        <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800 self-start">
          {[
            { id: 'ALL', label: `All (${allEntries.length})` },
            { id: 'Theory', label: `Theory (${theoryCount})` },
            { id: 'Practical', label: `Lab/PR (${practicalCount})` },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilter(btn.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                filter === btn.id
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Subject Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {filtered.map(([key, subj]) => {
          const stat = subjectStats[key] || { attended: 0, total: 0 };
          const pct = calculatePercentage(stat.attended, stat.total);
          const meta = getStatusCategory(pct, stat.total);
          const safeBunks = getSafeBunks(stat.attended, stat.total, 75);
          const catchup = getRequiredCatchup(stat.attended, stat.total, 75);

          return (
            <div
              key={key}
              className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-zinc-400">
                      {subj.code}
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-zinc-800 text-zinc-400">
                      {subj.type === 'Practical' ? 'LAB/PR' : 'TH'}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-semibold text-zinc-100 mt-1">
                    {subj.name}
                  </h3>
                </div>

                <div className="text-right shrink-0">
                  <div className={`text-lg font-bold font-mono ${meta.color}`}>
                    {pct}%
                  </div>
                  <div className="text-[11px] font-mono text-zinc-500">
                    {stat.attended}/{stat.total}
                    {subj.totalHours ? ` • Sem ${subj.totalHours}h` : ''}
                  </div>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="space-y-1">
                <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${meta.barColor}`}
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>
                {stat.total > 0 && (
                  <div className="text-[11px] font-mono text-zinc-400">
                    {pct >= 75
                      ? safeBunks > 0
                        ? `Can miss ${safeBunks} more hr${safeBunks > 1 ? 's' : ''}`
                        : 'Right at 75% target'
                      : `Attend next ${catchup} hr${catchup > 1 ? 's' : ''} for 75%`}
                  </div>
                )}
              </div>

              {/* Compact Meta */}
              <div className="pt-2.5 border-t border-zinc-800/80 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-zinc-400">
                <span className="inline-flex items-center gap-1">
                  <User className="w-3.5 h-3.5 text-zinc-500" />
                  {subj.faculty} ({subj.facultyShort})
                </span>
                <span className="inline-flex items-center gap-1 font-mono">
                  <MapPin className="w-3.5 h-3.5 text-zinc-500" />
                  {subj.room}
                </span>
                {subj.contact && (
                  <span className="inline-flex items-center gap-1 font-mono text-zinc-500">
                    <Phone className="w-3 h-3" />
                    {subj.contact}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
