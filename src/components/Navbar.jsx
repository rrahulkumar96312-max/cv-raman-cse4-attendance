import React from 'react';
import { CheckSquare, BookOpen, Calendar, User, Sun, Moon } from 'lucide-react';
import { LAB_GROUPS } from '../data/timetableData';
import { InstallButton } from './InstallButton';

export const Navbar = ({
  activeTab,
  setActiveTab,
  userGroup,
  setUserGroup,
  studentName,
  regNumber,
  onOpenProfileModal,
  theme = 'dark',
  onToggleTheme,
}) => {
  const tabs = [
    { id: 'today', label: 'Today', icon: CheckSquare },
    { id: 'subjects', label: 'Subjects', icon: BookOpen },
    { id: 'timetable', label: 'Timetable', icon: Calendar },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
      <div className="max-w-3xl lg:max-w-5xl mx-auto px-4 sm:px-6">
        {/* Top Row: Title / Optional Student Profile + Lab Group Toggle */}
        <div className="flex items-center justify-between h-14 sm:h-16 gap-3">
          <button
            type="button"
            onClick={onOpenProfileModal}
            className="flex items-center gap-2.5 min-w-0 text-left group cursor-pointer"
            title="Set or edit student name & registration number"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 font-bold text-sm shrink-0">
              {studentName ? studentName.charAt(0).toUpperCase() : <User className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-sm sm:text-base text-zinc-100 truncate group-hover:text-emerald-400 transition-colors">
                {studentName || '4th Sem CSE'}
              </div>
              <div className="text-[11px] text-zinc-400 font-mono truncate">
                {studentName ? `${regNumber || 'Student'} • 4th Sem` : 'Daily Attendance'}
              </div>
            </div>
          </button>

          {/* Theme Toggle + Install Button + Compact Lab Group Selector */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-zinc-100 transition-colors cursor-pointer"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-zinc-400" />
              )}
            </button>
            <InstallButton />
            <div className="flex items-center bg-zinc-900 p-0.5 rounded-lg border border-zinc-800 shrink-0">
              {LAB_GROUPS.map((grp) => (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setUserGroup(grp)}
                  className={`px-2.5 py-1 text-[11px] font-mono font-semibold rounded-md transition-all cursor-pointer ${
                    userGroup === grp
                      ? 'bg-emerald-500 text-zinc-950 shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {grp}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Simple 3-Tab Bar */}
        <nav className="grid grid-cols-3 gap-1 pb-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-zinc-800 text-zinc-100 border border-zinc-700/70'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-emerald-400' : 'text-zinc-500'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
