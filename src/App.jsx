import React, { useState, useEffect, useMemo } from 'react';
import { Navbar } from './components/Navbar';
import { TodaySchedule } from './components/TodaySchedule';
import { SubjectDirectory } from './components/SubjectDirectory';
import { TimetableView } from './components/TimetableView';
import { ProfileModal } from './components/ProfileModal';
import { SUBJECTS, WEEKLY_TIMETABLE, COLLEGE_INFO } from './data/timetableData';
import {
  calculatePercentage,
  getStatusCategory,
  getLabForGroup,
} from './utils/attendanceUtils';
import { formatDateKey, getDayCodeForDate } from './utils/calendarUtils';

const parseLocalDateKey = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export function App() {
  // Active Lab Group (GR1 / GR2 / GR3)
  const [userGroup, setUserGroup] = useState(() => {
    const saved = localStorage.getItem('cvrp_cse4_user_group');
    return ['GR1', 'GR2', 'GR3'].includes(saved) ? saved : 'GR1';
  });

  // Optional Student Profile (does NOT block first visit)
  const [studentName, setStudentName] = useState(() => {
    return localStorage.getItem('cvrp_student_name') || '';
  });
  const [regNumber, setRegNumber] = useState(() => {
    return localStorage.getItem('cvrp_reg_number') || '';
  });
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  // Simple 3-tab navigation
  const [activeTab, setActiveTab] = useState('today'); // 'today' | 'subjects' | 'timetable'

  // Date being marked (defaults to today)
  const [selectedDate, setSelectedDate] = useState(() => new Date());

  // Attendance records keyed by `${YYYY-MM-DD}_period_${idx}_${group}`
  const [attendanceRecords, setAttendanceRecords] = useState(() => {
    const saved = localStorage.getItem('cvrp_cse4_daily_records');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed;
      } catch (e) {
        console.error('Failed to parse daily attendance records', e);
      }
    }
    return {};
  });

  useEffect(() => {
    localStorage.setItem('cvrp_cse4_user_group', userGroup);
  }, [userGroup]);

  useEffect(() => {
    localStorage.setItem('cvrp_cse4_daily_records', JSON.stringify(attendanceRecords));
  }, [attendanceRecords]);

  // Single source of truth: compute subject & overall stats directly from daily records
  const { subjectStats, totalAttended, totalConducted } = useMemo(() => {
    const stats = {};
    Object.keys(SUBJECTS).forEach((key) => {
      stats[key] = { attended: 0, total: 0 };
    });

    Object.entries(attendanceRecords).forEach(([recordKey, status]) => {
      if (status !== 'present' && status !== 'absent') return;

      const match = recordKey.match(/^(\d{4}-\d{2}-\d{2})_period_(\d+)_(GR[123])$/);
      if (!match) return;

      const [, dateStr, idxStr, group] = match;
      if (group !== userGroup) return;

      const dayCode = getDayCodeForDate(parseLocalDateKey(dateStr));
      const dayData = WEEKLY_TIMETABLE[dayCode];
      const period = dayData?.periods?.[Number(idxStr)];
      if (!period || (period.type !== 'theory' && period.type !== 'lab_split')) return;

      const weight = period.durationHours || (period.type === 'lab_split' ? 2 : 1);
      const subjectKey =
        period.type === 'lab_split'
          ? getLabForGroup(period, group).subjectKey
          : period.subjectKey;

      if (!stats[subjectKey]) return;
      stats[subjectKey].total += weight;
      if (status === 'present') {
        stats[subjectKey].attended += weight;
      }
    });

    let attended = 0;
    let total = 0;
    Object.values(stats).forEach((s) => {
      attended += s.attended;
      total += s.total;
    });

    return { subjectStats: stats, totalAttended: attended, totalConducted: total };
  }, [attendanceRecords, userGroup]);

  const overallPercent = calculatePercentage(totalAttended, totalConducted);
  const statusMeta = getStatusCategory(overallPercent, totalConducted);

  const handleSaveProfile = (name, reg) => {
    setStudentName(name);
    setRegNumber(reg);
    localStorage.setItem('cvrp_student_name', name);
    localStorage.setItem('cvrp_reg_number', reg);
    setIsProfileModalOpen(false);
  };

  // Mark a single period (tapping the active status again unmarks it)
  const handleMarkPeriod = (recordKey, status) => {
    setAttendanceRecords((prev) => {
      const next = { ...prev };
      if (next[recordKey] === status) {
        delete next[recordKey];
      } else {
        next[recordKey] = status;
      }
      return next;
    });
  };

  // Mark every academic period on the selected date in one atomic update
  const handleMarkAllDay = (dateStr, dayCode, status) => {
    const dayData = WEEKLY_TIMETABLE[dayCode];
    if (!dayData) return;

    setAttendanceRecords((prev) => {
      const next = { ...prev };
      dayData.periods.forEach((period, idx) => {
        if (period.type === 'theory' || period.type === 'lab_split') {
          const key = `${dateStr}_period_${idx}_${userGroup}`;
          next[key] = status;
        }
      });
      return next;
    });
  };

  // Clear all marks for the selected date & group
  const handleClearDay = (dateStr, dayCode) => {
    const dayData = WEEKLY_TIMETABLE[dayCode];
    if (!dayData) return;

    setAttendanceRecords((prev) => {
      const next = { ...prev };
      dayData.periods.forEach((_, idx) => {
        delete next[`${dateStr}_period_${idx}_${userGroup}`];
      });
      return next;
    });
  };

  const todayKey = formatDateKey(new Date());

  return (
    <div className="min-h-[100dvh] bg-zinc-950 text-zinc-100 flex flex-col font-sans">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        userGroup={userGroup}
        setUserGroup={setUserGroup}
        studentName={studentName}
        regNumber={regNumber}
        onOpenProfileModal={() => setIsProfileModalOpen(true)}
      />

      <main className="flex-1 max-w-3xl lg:max-w-5xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7">
        {activeTab === 'today' && (
          <TodaySchedule
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
            todayKey={todayKey}
            userGroup={userGroup}
            attendanceRecords={attendanceRecords}
            onMarkPeriod={handleMarkPeriod}
            onMarkAllDay={handleMarkAllDay}
            onClearDay={handleClearDay}
            totalAttended={totalAttended}
            totalConducted={totalConducted}
            overallPercent={overallPercent}
            statusMeta={statusMeta}
          />
        )}

        {activeTab === 'subjects' && (
          <SubjectDirectory subjectStats={subjectStats} />
        )}

        {activeTab === 'timetable' && (
          <TimetableView userGroup={userGroup} />
        )}
      </main>

      <ProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        initialName={studentName}
        initialReg={regNumber}
        userGroup={userGroup}
        setUserGroup={setUserGroup}
        onSave={handleSaveProfile}
      />

      <footer className="border-t border-zinc-900 py-5 text-center text-[11px] text-zinc-500 font-mono">
        {COLLEGE_INFO.name} • {COLLEGE_INFO.semester} • W.E.F. {COLLEGE_INFO.wef}
      </footer>
    </div>
  );
}

export default App;
