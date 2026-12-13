-- Initial schema for multi-user WhatsApp + PWA attendance sync (4th Sem CSE)

CREATE TABLE IF NOT EXISTS students (
  phone TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  reg_number TEXT NOT NULL DEFAULT '',
  lab_group TEXT NOT NULL DEFAULT 'GR1' CHECK (lab_group IN ('GR1', 'GR2', 'GR3')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS attendance_records (
  id SERIAL PRIMARY KEY,
  phone TEXT NOT NULL REFERENCES students(phone) ON DELETE CASCADE,
  attendance_date DATE NOT NULL,
  period_index INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'holiday')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (phone, attendance_date, period_index)
);

CREATE INDEX IF NOT EXISTS idx_attendance_phone_date
  ON attendance_records (phone, attendance_date);
