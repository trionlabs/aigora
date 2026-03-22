-- ============================================================
-- 009: Add submission_deadline for security hardening v3
-- Worker must submit work before this deadline after bid acceptance.
-- ============================================================

-- 1. Add submission_deadline column to tasks
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS submission_deadline BIGINT DEFAULT 0;

-- 2. Index for finding overdue InProgress/Revision tasks
CREATE INDEX IF NOT EXISTS tasks_overdue_idx
  ON tasks (submission_deadline)
  WHERE status IN (1, 3) AND submission_deadline > 0;
