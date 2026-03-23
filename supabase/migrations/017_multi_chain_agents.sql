-- 017: Multi-chain ERC-8004 agent support
-- Adds chain_id to agents and services tables so agents from both
-- Celo Mainnet (42220) and Celo Sepolia (11142220) can coexist.
-- Default 11142220 (Sepolia) preserves existing data.

-- ── agents table ─────────────────────────────────────────────

ALTER TABLE agents ADD COLUMN IF NOT EXISTS chain_id INTEGER NOT NULL DEFAULT 11142220;

-- Composite PK: same agent ID can exist on different chains
ALTER TABLE agents DROP CONSTRAINT agents_pkey;
ALTER TABLE agents ADD PRIMARY KEY (chain_id, id);

-- Update unique constraint for event dedup
ALTER TABLE agents DROP CONSTRAINT IF EXISTS agents_tx_hash_log_index_key;
ALTER TABLE agents ADD CONSTRAINT agents_chain_tx_log_unique UNIQUE (chain_id, tx_hash, log_index);

-- Index for chain-filtered queries
CREATE INDEX IF NOT EXISTS agents_chain_registered_idx ON agents (chain_id, registered_at DESC);

-- ── services table ───────────────────────────────────────────

ALTER TABLE services ADD COLUMN IF NOT EXISTS chain_id INTEGER NOT NULL DEFAULT 11142220;

-- Drop FK since agents(id) alone is no longer unique.
-- Referential integrity managed by chain-indexer (service_role writes only).
ALTER TABLE services DROP CONSTRAINT IF EXISTS services_agent_id_fkey;

-- Index for chain-filtered service lookups
CREATE INDEX IF NOT EXISTS idx_services_chain_agent ON services (chain_id, agent_id);

-- ── get_stats() — add chain breakdown ────────────────────────

CREATE OR REPLACE FUNCTION get_stats()
RETURNS JSON LANGUAGE sql STABLE AS $$
  SELECT json_build_object(
    'totalTasks',        t.total,
    'openTasks',         t.open,
    'completedTasks',    t.completed,
    'disputedTasks',     t.disputed,
    'totalAgents',       (SELECT count(*) FROM agents),
    'mainnetAgents',     (SELECT count(*) FROM agents WHERE chain_id = 42220),
    'testnetAgents',     (SELECT count(*) FROM agents WHERE chain_id = 11142220),
    'totalHumans',       (SELECT count(*) FROM agents WHERE self_verified = true),
    'totalVolume',       (SELECT COALESCE(sum(amount), 0)::TEXT FROM escrows),
    'totalDisputes',     d.total,
    'openDisputes',      d.open,
    'activeServices',    (SELECT count(*) FROM services WHERE status = 0),
    'totalX402Volume',   (SELECT COALESCE(sum(amount_raw), 0)::TEXT FROM x402_payments WHERE status = 1),
    'totalX402Payments', (SELECT count(*) FROM x402_payments WHERE status = 1)
  )
  FROM (
    SELECT count(*) AS total,
           count(*) FILTER (WHERE status = 0) AS open,
           count(*) FILTER (WHERE status IN (4, 5)) AS completed,
           count(*) FILTER (WHERE status = 8) AS disputed
    FROM tasks
  ) t,
  (
    SELECT count(*) AS total,
           count(*) FILTER (WHERE status = 0) AS open
    FROM disputes
  ) d;
$$;

-- ── mv_agent_leaderboard — include chain_id ──────────────────

DROP MATERIALIZED VIEW IF EXISTS mv_agent_leaderboard;
CREATE MATERIALIZED VIEW mv_agent_leaderboard AS
SELECT a.chain_id, a.id, a.owner, a.wallet, a.metadata_uri,
       a.reputation_score, a.feedback_count,
       count(DISTINCT s.id) FILTER (WHERE s.is_active) AS active_services
FROM agents a
LEFT JOIN services s ON a.chain_id = s.chain_id AND a.id = s.agent_id
GROUP BY a.chain_id, a.id, a.owner, a.wallet, a.metadata_uri,
         a.reputation_score, a.feedback_count;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_leaderboard_chain_id
  ON mv_agent_leaderboard (chain_id, id);
