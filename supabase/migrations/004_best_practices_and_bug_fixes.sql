-- ============================================================
-- Migration 004: Bug Fixes + Wired Columns + Best Practices
--
-- Principle: every column added here has a handler that writes it.
-- No dead columns.
--
-- Fixes:
--   1. Broken index from 003 (references renamed column)
--   2. Broken increment_feedback_count function (wrong param type)
--   3. Columns the chain-indexer already writes (feedback_ipfs)
--   4. Columns wired in this PR (escrow lifecycle, activity recipient)
--   5. Triggers for denormalized fields (bid_count, last_action_at)
--   6. Indexes per Supabase best practices
--   7. Autovacuum tuning for high-churn tables
-- ============================================================

-- ── Fix 1: Broken index from 003 ─────────────────────────────
-- 003 created feedbacks_agent_ts_idx on (agent, "timestamp" DESC)
-- but 002 renamed "timestamp" → created_at. Drop and recreate.
DROP INDEX IF EXISTS feedbacks_agent_ts_idx;
CREATE INDEX IF NOT EXISTS feedbacks_agent_created_idx
  ON feedbacks (agent, created_at DESC);

-- ── Fix 2: increment_feedback_count signature ─────────────────
-- reputation.ts calls: rpc('increment_feedback_count', { p_agent_address: '0x...' })
-- 003 defined it as (p_agent_id BIGINT). Fix: accept TEXT, match on owner/wallet.
DROP FUNCTION IF EXISTS increment_feedback_count(BIGINT);
CREATE OR REPLACE FUNCTION increment_feedback_count(p_agent_address TEXT)
RETURNS VOID LANGUAGE sql AS $$
  UPDATE agents SET feedback_count = COALESCE(feedback_count, 0) + 1
  WHERE owner = lower(p_agent_address) OR wallet = lower(p_agent_address);
$$;

-- ── Fix 3: tasks columns (wired by chain-indexer) ─────────────

-- Written by RevisionRequested handler
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS feedback_ipfs TEXT;

-- Maintained by trigger (see below)
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS bid_count SMALLINT DEFAULT 0;

-- Updated by every handler that changes task state
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS last_action_at BIGINT;

-- Written by TaskDisputed handler
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS dispute_initiated_by TEXT;

-- ── Fix 4: escrow lifecycle columns (wired by escrow-vault.ts) ─

-- Set when BidAccepted (beneficiary = accepted worker)
ALTER TABLE escrows ADD COLUMN IF NOT EXISTS beneficiary TEXT;

-- Timestamps set by Released/Refunded/Disputed handlers
ALTER TABLE escrows ADD COLUMN IF NOT EXISTS released_at BIGINT;
ALTER TABLE escrows ADD COLUMN IF NOT EXISTS refunded_at BIGINT;
ALTER TABLE escrows ADD COLUMN IF NOT EXISTS disputed_at BIGINT;

-- Set by DisputeSettled handler
ALTER TABLE escrows ADD COLUMN IF NOT EXISTS resolution_type SMALLINT;
ALTER TABLE escrows ADD COLUMN IF NOT EXISTS dispute_worker_payout NUMERIC(38,0);
ALTER TABLE escrows ADD COLUMN IF NOT EXISTS dispute_poster_payout NUMERIC(38,0);

-- ── Fix 5: activity_feed.recipient (wired by all handlers) ────

ALTER TABLE activity_feed ADD COLUMN IF NOT EXISTS recipient TEXT;

-- ── Fix 6: agents extended columns (wired by handlers) ────────

-- Populated by metadata cache hydration
ALTER TABLE agents ADD COLUMN IF NOT EXISTS metadata_json JSONB;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS metadata_fetched_at TIMESTAMPTZ;

-- Updated by dispute resolution handler
ALTER TABLE agents ADD COLUMN IF NOT EXISTS dispute_loss_count SMALLINT DEFAULT 0;

-- Updated by escrow release handler
ALTER TABLE agents ADD COLUMN IF NOT EXISTS total_earnings_wei NUMERIC(38,0) DEFAULT 0;

-- Updated by any handler touching this agent
ALTER TABLE agents ADD COLUMN IF NOT EXISTS last_activity_at BIGINT;

-- ── Fix 7: feedbacks expansion (ERC-8004 tags) ───────────────

ALTER TABLE feedbacks ADD COLUMN IF NOT EXISTS task_id BIGINT REFERENCES tasks(id);
ALTER TABLE feedbacks ADD COLUMN IF NOT EXISTS tag1 TEXT DEFAULT '';
ALTER TABLE feedbacks ADD COLUMN IF NOT EXISTS tag2 TEXT DEFAULT '';
ALTER TABLE feedbacks ADD COLUMN IF NOT EXISTS endpoint TEXT DEFAULT '';
ALTER TABLE feedbacks ADD COLUMN IF NOT EXISTS feedback_uri TEXT DEFAULT '';
ALTER TABLE feedbacks ADD COLUMN IF NOT EXISTS feedback_hash TEXT DEFAULT '';
ALTER TABLE feedbacks ADD COLUMN IF NOT EXISTS response_uri TEXT DEFAULT '';
ALTER TABLE feedbacks ADD COLUMN IF NOT EXISTS is_revoked BOOLEAN DEFAULT false;
ALTER TABLE feedbacks ADD COLUMN IF NOT EXISTS value_decimals SMALLINT DEFAULT 0;

-- ── Fix 8: disputes expansion ─────────────────────────────────

ALTER TABLE disputes ADD COLUMN IF NOT EXISTS initiated_by_side SMALLINT;

-- ── Function: increment_agent_earnings (called by escrow-vault handler) ──

CREATE OR REPLACE FUNCTION increment_agent_earnings(p_wallet TEXT, p_task_id BIGINT)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  v_amount BIGINT;
  v_fee BIGINT;
BEGIN
  SELECT amount, fee INTO v_amount, v_fee
  FROM escrows WHERE task_id = p_task_id;

  IF v_amount IS NOT NULL THEN
    UPDATE agents SET
      total_earnings_wei = COALESCE(total_earnings_wei, 0) + (v_amount - v_fee),
      total_tasks = COALESCE(total_tasks, 0) + 1,
      last_activity_at = EXTRACT(EPOCH FROM now())::BIGINT
    WHERE wallet = lower(p_wallet) OR owner = lower(p_wallet);
  END IF;
END;
$$;

-- ── Trigger: bid_count maintenance ────────────────────────────
-- Automatically maintained by Postgres, not application code.

CREATE OR REPLACE FUNCTION trg_update_bid_count()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE tasks SET bid_count = bid_count + 1 WHERE id = NEW.task_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE tasks SET bid_count = GREATEST(bid_count - 1, 0) WHERE id = OLD.task_id;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_bids_count ON bids;
CREATE TRIGGER trg_bids_count
  AFTER INSERT OR DELETE ON bids
  FOR EACH ROW EXECUTE FUNCTION trg_update_bid_count();

-- Backfill bid_count from existing data
UPDATE tasks t SET bid_count = (
  SELECT count(*)::SMALLINT FROM bids b WHERE b.task_id = t.id
) WHERE EXISTS (SELECT 1 FROM bids b WHERE b.task_id = t.id);

-- ── Trigger: last_action_at maintenance ───────────────────────

CREATE OR REPLACE FUNCTION trg_update_last_action()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.last_action_at = EXTRACT(EPOCH FROM now())::BIGINT;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tasks_last_action ON tasks;
CREATE TRIGGER trg_tasks_last_action
  BEFORE UPDATE ON tasks
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION trg_update_last_action();

-- ── Indexes: Supabase best practices ──────────────────────────

-- Covering index: task browse (index-only scan for listing page)
CREATE INDEX IF NOT EXISTS idx_tasks_browse
  ON tasks (status, category, created_at DESC)
  INCLUDE (poster, budget, spec_ipfs, deadline, bid_count);

-- Partial: pending bids per task (poster reviewing bids)
CREATE INDEX IF NOT EXISTS idx_bids_pending
  ON bids (task_id, created_at DESC) WHERE status = 0;

-- Partial: tasks needing auto-approve
CREATE INDEX IF NOT EXISTS idx_tasks_review_deadline
  ON tasks (review_deadline) WHERE status = 2 AND review_deadline > 0;

-- Recently active tasks
CREATE INDEX IF NOT EXISTS idx_tasks_last_action
  ON tasks (last_action_at DESC NULLS LAST);

-- Escrow beneficiary for earnings queries
CREATE INDEX IF NOT EXISTS idx_escrows_beneficiary
  ON escrows (beneficiary) WHERE beneficiary IS NOT NULL;

-- Activity feed recipient for notifications
CREATE INDEX IF NOT EXISTS idx_activity_recipient
  ON activity_feed (recipient) WHERE recipient IS NOT NULL;

-- Agent leaderboard
CREATE INDEX IF NOT EXISTS idx_agents_reputation
  ON agents (reputation_score DESC);

-- Agent metadata JSONB search
CREATE INDEX IF NOT EXISTS idx_agents_metadata_gin
  ON agents USING gin (metadata_json jsonb_path_ops);

-- Feedbacks by task (service/task reviews)
CREATE INDEX IF NOT EXISTS idx_feedbacks_task
  ON feedbacks (task_id) WHERE task_id IS NOT NULL;

-- Feedbacks by tag (ERC-8004 tag filtering)
CREATE INDEX IF NOT EXISTS idx_feedbacks_tag1
  ON feedbacks (agent, tag1, created_at DESC) WHERE tag1 != '';

-- ── Autovacuum tuning for high-churn tables ───────────────────

ALTER TABLE activity_feed SET (
  autovacuum_vacuum_scale_factor = 0.05,
  autovacuum_analyze_scale_factor = 0.02
);

ALTER TABLE bids SET (
  autovacuum_vacuum_scale_factor = 0.05,
  autovacuum_analyze_scale_factor = 0.02
);

ALTER TABLE tasks SET (
  autovacuum_vacuum_scale_factor = 0.05,
  autovacuum_analyze_scale_factor = 0.02
);

-- ── Drop redundant indexes ────────────────────────────────────
-- tasks_poster_idx is prefix of tasks_poster_status_idx
DROP INDEX IF EXISTS tasks_poster_idx;
-- tasks_status_category_idx superseded by idx_tasks_browse
DROP INDEX IF EXISTS tasks_status_category_idx;

-- ── RLS for new columns (inherited from existing policies) ────
-- No new RLS needed — existing table policies cover new columns.
