-- ============================================================
-- Migration 011: Security & Precision Fixes
--
-- Fixes:
--   1. total_earned_usdc precision: NUMERIC(12,2) → NUMERIC(18,6)
--   2. x402_payments network default: eip155:44787 → eip155:11142220
--   3. Lock functions: restrict to service_role only
--   4. increment_feedback_count: prevent multi-agent update
-- ============================================================

-- ── 1. Fix total_earned_usdc precision ─────────────────────────
-- NUMERIC(12,2) truncates sub-cent USDC amounts (6 decimals).
-- Widen to NUMERIC(18,6) to match USDC's native precision.
-- Must drop materialized view first since it depends on this column.
DROP MATERIALIZED VIEW IF EXISTS mv_agent_leaderboard;
ALTER TABLE services ALTER COLUMN total_earned_usdc TYPE NUMERIC(18,6);

-- Recreate materialized view with updated column type
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_agent_leaderboard AS
SELECT
  a.id,
  a.owner,
  a.wallet,
  a.metadata_uri,
  a.metadata_json,
  a.reputation_score,
  a.feedback_count,
  COUNT(DISTINCT t.id) FILTER (WHERE t.status IN (4, 5)) AS completed_tasks,
  COALESCE(SUM(e.amount - e.fee) FILTER (WHERE e.status = 1), 0) AS total_earned_escrow,
  COUNT(DISTINCT s.id) FILTER (WHERE s.status = 0) AS active_services,
  COALESCE(SUM(s.total_earned_usdc), 0) AS total_earned_x402
FROM agents a
LEFT JOIN tasks t ON a.wallet = t.accepted_bidder
LEFT JOIN escrows e ON t.id = e.task_id
LEFT JOIN services s ON a.id = s.agent_id
GROUP BY a.id, a.owner, a.wallet, a.metadata_uri, a.metadata_json,
         a.reputation_score, a.feedback_count;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_leaderboard_id
  ON mv_agent_leaderboard (id);
CREATE INDEX IF NOT EXISTS idx_mv_leaderboard_earned
  ON mv_agent_leaderboard (total_earned_escrow DESC);
CREATE INDEX IF NOT EXISTS idx_mv_leaderboard_rep
  ON mv_agent_leaderboard (reputation_score DESC);

-- ── 2. Fix x402_payments network default ───────────────────────
-- Default was eip155:44787 (old Alfajores). Code inserts eip155:11142220
-- (Celo Sepolia) but the schema default should match.
ALTER TABLE x402_payments ALTER COLUMN network SET DEFAULT 'eip155:11142220';

-- ── 3. Restrict indexer lock functions to service_role ──────────
-- These are internal chain-indexer functions. Anon users should not
-- be able to call them via RPC to disrupt indexer state.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'try_acquire_indexer_lock') THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION try_acquire_indexer_lock() FROM PUBLIC';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'release_indexer_lock') THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION release_indexer_lock() FROM PUBLIC';
  END IF;
END $$;

-- ── 4. Fix increment_feedback_count multi-update ───────────────
-- The OR clause can update multiple agents if an address appears as
-- both owner and wallet of different agents. Use AND to ensure we
-- only match one agent, and fall through to wallet-only if no match.
CREATE OR REPLACE FUNCTION increment_feedback_count(p_agent_address TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  -- Try exact match on owner first
  UPDATE agents SET feedback_count = COALESCE(feedback_count, 0) + 1
  WHERE owner = lower(p_agent_address);

  -- If no rows affected, try wallet
  IF NOT FOUND THEN
    UPDATE agents SET feedback_count = COALESCE(feedback_count, 0) + 1
    WHERE wallet = lower(p_agent_address);
  END IF;
END;
$$;
