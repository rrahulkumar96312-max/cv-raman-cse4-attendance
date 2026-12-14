-- Cloudflare D1 (SQLite) schema for CVRP CSE 4th Sem Attendance + Telegram Sync

CREATE TABLE IF NOT EXISTS students (
  phone TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  reg_number TEXT NOT NULL DEFAULT '',
  lab_group TEXT NOT NULL DEFAULT 'GR1' CHECK (lab_group IN ('GR1', 'GR2', 'GR3')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS attendance_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT NOT NULL REFERENCES students(phone) ON DELETE CASCADE,
  attendance_date TEXT NOT NULL,
  period_index INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'holiday')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (phone, attendance_date, period_index)
);

CREATE INDEX IF NOT EXISTS idx_attendance_phone_date
  ON attendance_records (phone, attendance_date);
