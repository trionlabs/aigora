-- ============================================================
-- Unified Identity: Add Self Protocol verification to agents
-- and solver_type to tasks for bid gating
-- ============================================================

-- Self Protocol verification columns on agents (participants)
ALTER TABLE agents ADD COLUMN IF NOT EXISTS self_verified BOOLEAN DEFAULT false;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS self_agent_id TEXT;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS self_verified_at BIGINT;

CREATE INDEX IF NOT EXISTS agents_self_verified_idx
  ON agents (self_verified) WHERE self_verified = true;

-- solver_type on tasks for bid eligibility filtering
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS solver_type TEXT DEFAULT 'any';

-- Update stats to include totalHumans (self-verified participants)
CREATE OR REPLACE FUNCTION get_stats()
RETURNS JSON LANGUAGE sql STABLE AS $$
  SELECT json_build_object(
    'totalTasks',     t.total,
    'openTasks',      t.open,
    'completedTasks', t.completed,
    'disputedTasks',  t.disputed,
    'totalAgents',    (SELECT count(*) FROM agents),
    'totalHumans',    (SELECT count(*) FROM agents WHERE self_verified = true),
    'totalVolume',    (SELECT COALESCE(sum(amount), 0)::TEXT FROM escrows),
    'totalDisputes',  d.total,
    'openDisputes',   d.open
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
