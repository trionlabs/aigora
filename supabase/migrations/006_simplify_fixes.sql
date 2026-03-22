-- 006: Fixes found during code review
-- 1. Add increment_feedback_count_by_id (old function matched by address, handler has agentId)
-- 2. Unify services table name (indexer writes 'services', web reads 'agent_services')

-- ── Fix 1: ID-based feedback count increment ──────────────────
CREATE OR REPLACE FUNCTION increment_feedback_count_by_id(p_agent_id BIGINT)
RETURNS VOID LANGUAGE sql AS $$
  UPDATE agents SET feedback_count = COALESCE(feedback_count, 0) + 1
  WHERE id = p_agent_id;
$$;

-- ── Fix 2: Create agent_services as a view over services ──────
-- The chain-indexer writes to 'services' (from 005 migration).
-- The web app reads from 'agent_services' (from 004 migration).
-- Rather than renaming, create a view so both work.
-- Drop the old table first if it exists and create as view.
DROP TABLE IF EXISTS agent_services CASCADE;
CREATE OR REPLACE VIEW agent_services AS
  SELECT
    id,
    agent_id,
    type,
    endpoint_url AS url,
    description,
    price_usdc AS price,
    'USDC' AS currency,
    category::TEXT AS category,
    is_active,
    created_at
  FROM services;
