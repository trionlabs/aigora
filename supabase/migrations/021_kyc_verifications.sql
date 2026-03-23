-- 021: Decouple KYC verification from agent registration ordering.
-- KYC events stored independently; agent-registry handler
-- retroactively applies KYC when the agent registers later.

CREATE TABLE IF NOT EXISTS kyc_verifications (
  chain_id       INTEGER NOT NULL DEFAULT 11142220,
  wallet         TEXT NOT NULL CHECK (wallet = lower(wallet)),
  kyc_level      SMALLINT DEFAULT 0,
  kyc_ofac_clean BOOLEAN DEFAULT false,
  kyc_older_than INTEGER,
  kyc_nullifier  TEXT,
  self_agent_id  TEXT,
  verified_at    BIGINT,
  tx_hash        TEXT NOT NULL,
  log_index      INTEGER NOT NULL,
  block_number   BIGINT,
  PRIMARY KEY (chain_id, wallet)
);

ALTER TABLE kyc_verifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read kyc_verifications" ON kyc_verifications FOR SELECT USING (true);
CREATE POLICY "Service write kyc_verifications" ON kyc_verifications FOR ALL TO service_role USING (true);
