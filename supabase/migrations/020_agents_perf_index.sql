-- Default agent listing: WHERE self_verified = false [AND chain_id = ?] ORDER BY reputation_score DESC
CREATE INDEX IF NOT EXISTS idx_agents_chain_rep
  ON agents (self_verified, chain_id, reputation_score DESC);
