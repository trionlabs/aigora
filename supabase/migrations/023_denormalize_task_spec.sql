-- Denormalize spec title/description into tasks table
-- so the frontend never needs to hit IPFS on list pages.

ALTER TABLE tasks ADD COLUMN IF NOT EXISTS spec_title TEXT;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS spec_description TEXT;

-- Covering index for tasks browse query — includes denormalized spec columns
-- Replaces idx_tasks_browse which didn't include spec_title/spec_description
DROP INDEX IF EXISTS idx_tasks_browse;
CREATE INDEX IF NOT EXISTS idx_tasks_browse
  ON tasks (status, created_at DESC, id DESC)
  INCLUDE (poster, budget, category, spec_ipfs, solver_type, accepted_bidder, spec_title, spec_description)
  WHERE status IN (0, 1, 2, 3);

-- Composite index for cursor-based pagination (all statuses)
CREATE INDEX IF NOT EXISTS idx_tasks_cursor_page
  ON tasks (created_at DESC, id DESC);
