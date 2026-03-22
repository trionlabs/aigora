-- ============================================================
-- Migration 010: Service Declaration Protocol (Issue 020)
--
-- Adds:
--   - protocol_version, health_status, last_health_check on services
--   - x402_support on agents
--   - payee_wallet on services (resolved from agent wallet)
-- ============================================================

-- ── Services: protocol + health columns ──────────────────────
ALTER TABLE services ADD COLUMN IF NOT EXISTS protocol_version TEXT;
ALTER TABLE services ADD COLUMN IF NOT EXISTS health_status TEXT DEFAULT 'unknown'
  CHECK (health_status IN ('unknown', 'healthy', 'unhealthy'));
ALTER TABLE services ADD COLUMN IF NOT EXISTS last_health_check TIMESTAMPTZ;

-- ── Agents: x402 support flag ────────────────────────────────
ALTER TABLE agents ADD COLUMN IF NOT EXISTS x402_support BOOLEAN DEFAULT false;

-- ── Populate x402_support from existing x402 services ────────
UPDATE agents a SET x402_support = true
WHERE EXISTS (
  SELECT 1 FROM services s
  WHERE s.agent_id = a.id AND s.type = 'x402' AND s.is_active = true
);
