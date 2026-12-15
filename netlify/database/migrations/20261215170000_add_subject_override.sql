-- Add optional subject_key override per attendance slot (when another teacher takes another subject)

ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS subject_key TEXT;
