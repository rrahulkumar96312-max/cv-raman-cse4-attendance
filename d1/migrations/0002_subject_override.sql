-- Add optional subject_key override per attendance slot (when another teacher takes another subject)

ALTER TABLE attendance_records ADD COLUMN subject_key TEXT;
