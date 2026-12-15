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

const syncToServer = async (method, payload) => {
  try {
    await fetch('/api/attendance', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    // Offline or no backend running — localStorage keeps everything safe.
  }
};

export function App() {
  // Theme ('dark' | 'light')
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('cvrp_theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  useEffect(() => {
    localStorage.setItem('cvrp_theme', theme);
    document.documentElement.dataset.theme = theme;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'light' ? '#f4f4f5' : '#09090b');
    }
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  // Active Lab Group (GR1 / GR2 / GR3)
  const [userGroup, setUserGroup] = useState(() => {
    const saved = localStorage.getItem('cvrp_cse4_user_group');
    return ['GR1', 'GR2', 'GR3'].includes(saved) ? saved : 'GR1';
  });

  // Optional Student Profile & WhatsApp Sync Number (does NOT block first visit)
  const [studentName, setStudentName] = useState(() => {
    return localStorage.getItem('cvrp_student_name') || '';
  });
  const [regNumber, setRegNumber] = useState(() => {
    return localStorage.getItem('cvrp_reg_number') || '';
  });
  const [whatsappPhone, setWhatsappPhone] = useState(() => {
    return localStorage.getItem('cvrp_whatsapp_phone') || '';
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

  // Subject overrides when another teacher takes another subject (`recordKey` -> `subjectKey`)
  const [subjectOverrides, setSubjectOverrides] = useState(() => {
    const saved = localStorage.getItem('cvrp_cse4_subject_overrides');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed;
      } catch (e) {
        console.error('Failed to parse subject overrides', e);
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

  useEffect(() => {
    localStorage.setItem('cvrp_cse4_subject_overrides', JSON.stringify(subjectOverrides));
  }, [subjectOverrides]);

  const isSyncEnabled = (id) =>
    typeof id === 'string' && (id.startsWith('tg:') ? id.length >= 8 : id.length >= 10);

  const handleChangeGroup = (newGroup) => {
    setUserGroup(newGroup);
    if (isSyncEnabled(whatsappPhone)) {
      syncToServer('PUT', {
        phone: whatsappPhone,
        name: studentName,
        regNumber,
        labGroup: newGroup,
      });
    }
  };

  // Pull synced attendance from Netlify Postgres (on mount, phone change, and app focus)
  useEffect(() => {
    if (!isSyncEnabled(whatsappPhone)) return;

    let cancelled = false;
    const pullFromServer = () => {
      fetch(`/api/attendance?phone=${encodeURIComponent(whatsappPhone)}`, {
        cache: 'no-store',
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (cancelled || !data) return;
          const targetGroup = ['GR1', 'GR2', 'GR3'].includes(data.student?.labGroup)
            ? data.student.labGroup
            : 'GR1';

          if (data.student) {
            if (data.student.name) {
              setStudentName(data.student.name);
              localStorage.setItem('cvrp_student_name', data.student.name);
            }
            if (data.student.regNumber) {
              setRegNumber(data.student.regNumber);
              localStorage.setItem('cvrp_reg_number', data.student.regNumber);
            }
            if (['GR1', 'GR2', 'GR3'].includes(data.student.labGroup)) {
              setUserGroup(data.student.labGroup);
            }
          }

          if (data.records) {
            setAttendanceRecords((prev) => {
              const next = {};
              Object.entries(prev).forEach(([k, v]) => {
                if (!k.endsWith(`_${targetGroup}`)) next[k] = v;
              });
              return { ...next, ...data.records };
            });
          }

          if (data.overrides) {
            setSubjectOverrides((prev) => {
              const next = {};
              Object.entries(prev).forEach(([k, v]) => {
                if (!k.endsWith(`_${targetGroup}`)) next[k] = v;
              });
              return { ...next, ...data.overrides };
            });
          }
        })
        .catch(() => {
          // Offline or local dev without Netlify backend
        });
    };

    pullFromServer();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') pullFromServer();
    };
    window.addEventListener('focus', pullFromServer);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      window.removeEventListener('focus', pullFromServer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [whatsappPhone]);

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
      const defaultSubjectKey =
        period.type === 'lab_split'
          ? getLabForGroup(period, group).subjectKey
          : period.subjectKey;
      const overrideKey = subjectOverrides[recordKey];
      const subjectKey = overrideKey && SUBJECTS[overrideKey] ? overrideKey : defaultSubjectKey;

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
  }, [attendanceRecords, subjectOverrides, userGroup]);

  const overallPercent = calculatePercentage(totalAttended, totalConducted);
  const statusMeta = getStatusCategory(overallPercent, totalConducted);

  const handleSaveProfile = (name, reg, phone) => {
    setStudentName(name);
    setRegNumber(reg);
    setWhatsappPhone(phone);
    localStorage.setItem('cvrp_student_name', name);
    localStorage.setItem('cvrp_reg_number', reg);
    localStorage.setItem('cvrp_whatsapp_phone', phone);
    setIsProfileModalOpen(false);

    if (isSyncEnabled(phone)) {
      syncToServer('PUT', {
        phone,
        name,
        regNumber: reg,
        labGroup: userGroup,
      });
    }
  };

  // Mark a single period (tapping the active status again unmarks it)
  const handleMarkPeriod = (recordKey, status) => {
    const nextStatus = attendanceRecords[recordKey] === status ? null : status;
    setAttendanceRecords((prev) => {
      const next = { ...prev };
      if (nextStatus === null) {
        delete next[recordKey];
      } else {
        next[recordKey] = nextStatus;
      }
      return next;
    });

    if (nextStatus === null) {
      setSubjectOverrides((prev) => {
        if (!prev[recordKey]) return prev;
        const next = { ...prev };
        delete next[recordKey];
        return next;
      });
    }

    if (isSyncEnabled(whatsappPhone)) {
      const match = recordKey.match(/^(\d{4}-\d{2}-\d{2})_period_(\d+)_(GR[123])$/);
      if (match) {
        syncToServer('POST', {
          phone: whatsappPhone,
          labGroup: userGroup,
          action: 'mark',
          date: match[1],
          periodIndex: Number(match[2]),
          status: nextStatus,
          subjectKey: nextStatus === null ? null : subjectOverrides[recordKey] || null,
        });
      }
    }
  };

  // Swap subject when another teacher takes another subject in this slot
  const handleSwapSubject = (recordKey, defaultSubjectKey, newSubjectKey) => {
    const finalKey = !newSubjectKey || newSubjectKey === defaultSubjectKey ? null : newSubjectKey;

    setSubjectOverrides((prev) => {
      const next = { ...prev };
      if (finalKey === null) {
        delete next[recordKey];
      } else {
        next[recordKey] = finalKey;
      }
      return next;
    });

    // If unmarked and user picked a substitute subject, default to 'present'
    const currentStatus = attendanceRecords[recordKey];
    const effectiveStatus = currentStatus || (finalKey ? 'present' : null);
    if (!currentStatus && finalKey) {
      setAttendanceRecords((prev) => ({ ...prev, [recordKey]: 'present' }));
    }

    if (isSyncEnabled(whatsappPhone)) {
      const match = recordKey.match(/^(\d{4}-\d{2}-\d{2})_period_(\d+)_(GR[123])$/);
      if (match) {
        syncToServer('POST', {
          phone: whatsappPhone,
          labGroup: userGroup,
          action: 'swap',
          date: match[1],
          periodIndex: Number(match[2]),
          subjectKey: finalKey,
          status: effectiveStatus || 'present',
        });
      }
    }
  };

  // Mark every academic period on the selected date in one atomic update
  const handleMarkAllDay = (dateStr, dayCode, status) => {
    const dayData = WEEKLY_TIMETABLE[dayCode];
    if (!dayData) return;

    const periodIndices = [];
    setAttendanceRecords((prev) => {
      const next = { ...prev };
      dayData.periods.forEach((period, idx) => {
        if (period.type === 'theory' || period.type === 'lab_split') {
          next[`${dateStr}_period_${idx}_${userGroup}`] = status;
          periodIndices.push(idx);
        }
      });
      return next;
    });

    if (isSyncEnabled(whatsappPhone) && periodIndices.length > 0) {
      syncToServer('POST', {
        phone: whatsappPhone,
        labGroup: userGroup,
        action: 'batch',
        date: dateStr,
        periodIndices,
        status,
      });
    }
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

    setSubjectOverrides((prev) => {
      const next = { ...prev };
      dayData.periods.forEach((_, idx) => {
        delete next[`${dateStr}_period_${idx}_${userGroup}`];
      });
      return next;
    });

    if (isSyncEnabled(whatsappPhone)) {
      syncToServer('POST', {
        phone: whatsappPhone,
        labGroup: userGroup,
        action: 'clear',
        date: dateStr,
      });
    }
  };

  const todayKey = formatDateKey(new Date());

  return (
    <div className="min-h-[100dvh] bg-zinc-950 text-zinc-100 flex flex-col font-sans">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        userGroup={userGroup}
        setUserGroup={handleChangeGroup}
        studentName={studentName}
        regNumber={regNumber}
        onOpenProfileModal={() => setIsProfileModalOpen(true)}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <main className="flex-1 max-w-3xl lg:max-w-5xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7">
        {activeTab === 'today' && (
          <TodaySchedule
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
            todayKey={todayKey}
            userGroup={userGroup}
            attendanceRecords={attendanceRecords}
            subjectOverrides={subjectOverrides}
            onMarkPeriod={handleMarkPeriod}
            onSwapSubject={handleSwapSubject}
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
        initialPhone={whatsappPhone}
        userGroup={userGroup}
        setUserGroup={handleChangeGroup}
        onSave={handleSaveProfile}
      />

      <footer className="border-t border-zinc-900 py-5 text-center text-[11px] text-zinc-500 font-mono">
        {COLLEGE_INFO.name} • {COLLEGE_INFO.semester} • W.E.F. {COLLEGE_INFO.wef}
      </footer>
    </div>
  );
}

export default App;
