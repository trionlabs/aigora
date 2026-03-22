-- ============================================================
-- Agent Services: x402 API endpoint marketplace
-- Populated by chain-indexer from ERC-8004 agent metadata
-- ============================================================

CREATE TABLE agent_services (
  id          TEXT PRIMARY KEY,           -- {agentId}-{hash(url)}
  agent_id    BIGINT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  type        TEXT NOT NULL,              -- 'x402', 'a2a', 'mcp', 'rest', 'wallet'
  url         TEXT NOT NULL,
  description TEXT,
  price       TEXT,                       -- formatted: "0.01" (USDC per call)
  currency    TEXT DEFAULT 'USDC',
  category    TEXT,                       -- 'data', 'inference', 'analysis', 'trading', etc.
  is_active   BOOLEAN DEFAULT true,
  created_at  TIMESTAMPTZ DEFAULT now(),
  updated_at  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX agent_services_agent_idx ON agent_services (agent_id);
CREATE INDEX agent_services_type_idx ON agent_services (type);
CREATE INDEX agent_services_category_idx ON agent_services (category) WHERE category IS NOT NULL;
CREATE INDEX agent_services_active_idx ON agent_services (is_active, created_at DESC) WHERE is_active = true;

-- RLS: public read, service_role write
ALTER TABLE agent_services ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read services" ON agent_services FOR SELECT USING (true);
CREATE POLICY "Service write services" ON agent_services FOR ALL TO service_role USING (true);

-- Realtime for live service updates
ALTER PUBLICATION supabase_realtime ADD TABLE agent_services;
