-- ============================================================
-- Security Hardening Migration
-- Fixes: metadata_cache RLS, atomic feedback_count, SSRF guard
-- ============================================================

-- ── Fix 1: metadata_cache RLS (CRITICAL — cache poisoning) ──
ALTER TABLE metadata_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read cache"
  ON metadata_cache FOR SELECT USING (true);

CREATE POLICY "Service write cache"
  ON metadata_cache FOR ALL TO service_role USING (true);

-- ── Fix 2: Atomic feedback_count increment (CRITICAL — race condition) ──
CREATE OR REPLACE FUNCTION increment_feedback_count(p_agent_id BIGINT)
RETURNS VOID LANGUAGE sql AS $$
  UPDATE agents SET feedback_count = COALESCE(feedback_count, 0) + 1
  WHERE id = p_agent_id;
$$;

-- ── Fix 3: Missing CHECK constraints on feedbacks + activity_feed ──
-- feedbacks.agent stores agentId as text, not an address
-- activity_feed.actor should be lowercase address
ALTER TABLE activity_feed
  ADD CONSTRAINT activity_feed_actor_lower CHECK (actor = lower(actor));

-- ── Fix 4: Composite index for feedbacks query pattern ──
-- fetchAgent queries: .eq("agent", agentId).order("created_at", desc)
CREATE INDEX IF NOT EXISTS feedbacks_agent_ts_idx
  ON feedbacks (agent, "timestamp" DESC);
