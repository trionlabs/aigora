-- 012: Verification results storage for checklist-based task review
-- Stores per-task, per-revision review results from poster, L1, and L2 sources.

CREATE TABLE IF NOT EXISTS verification_results (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id         BIGINT NOT NULL,
  reviewer        TEXT NOT NULL CHECK (reviewer = lower(reviewer)),
  revision_number SMALLINT NOT NULL DEFAULT 0,
  source          TEXT NOT NULL CHECK (source IN ('poster', 'l1', 'l2')),
  decision        TEXT NOT NULL CHECK (decision IN ('approve', 'revision', 'dispute')),
  weighted_score  NUMERIC(5,2) NOT NULL,
  items           JSONB NOT NULL,       -- ChecklistItemReview[] array
  review_cid      TEXT,                 -- IPFS CID of full ChecklistReview document
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vr_task ON verification_results (task_id);
CREATE INDEX IF NOT EXISTS idx_vr_task_rev ON verification_results (task_id, revision_number);

-- RLS: public read, authenticated insert
ALTER TABLE verification_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "verification_results_read" ON verification_results
  FOR SELECT USING (true);

CREATE POLICY "verification_results_insert" ON verification_results
  FOR INSERT WITH CHECK (true);
