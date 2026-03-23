-- ============================================================
-- Migration 016: Verification Pipeline Hardening
--
-- Fixes:
--   1. Unique constraint — one review per (task, reviewer, revision, source)
--   2. Foreign key — task_id must reference tasks(id)
--   3. verification_hash column — on-chain anchor (keccak256 via giveFeedback)
-- ============================================================

-- ── 1. Dedup any existing rows before adding unique constraint ──
DELETE FROM verification_results
WHERE id NOT IN (
  SELECT id FROM (
    SELECT DISTINCT ON (task_id, reviewer, revision_number, source) id
    FROM verification_results
    ORDER BY task_id, reviewer, revision_number, source, created_at ASC
  ) survivors
);

-- ── 2. Unique constraint: one review per (task, reviewer, revision, source) ──
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_vr_task_reviewer_rev_source'
  ) THEN
    ALTER TABLE verification_results
      ADD CONSTRAINT uq_vr_task_reviewer_rev_source
      UNIQUE (task_id, reviewer, revision_number, source);
  END IF;
END $$;

-- ── 3. Foreign key: task_id → tasks(id) ──
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_vr_task_id'
  ) THEN
    ALTER TABLE verification_results
      ADD CONSTRAINT fk_vr_task_id
      FOREIGN KEY (task_id) REFERENCES tasks(id);
  END IF;
END $$;

-- ── 4. On-chain anchor hash (keccak256 committed via giveFeedback) ──
ALTER TABLE verification_results
  ADD COLUMN IF NOT EXISTS verification_hash TEXT;
