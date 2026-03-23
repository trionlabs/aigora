-- ============================================================
-- KYC V2: Granular disclosure attributes from Self Protocol V2
-- Adds kyc_level (1=Basic, 2=Standard, 3=Enhanced) and
-- verified attributes (age, OFAC, nationality, nullifier).
-- ============================================================

ALTER TABLE agents ADD COLUMN IF NOT EXISTS kyc_level SMALLINT DEFAULT 0;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS kyc_older_than INTEGER;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS kyc_ofac_clean BOOLEAN DEFAULT false;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS kyc_nationality TEXT;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS kyc_nullifier TEXT;

-- Partial index: only agents with KYC > 0
CREATE INDEX IF NOT EXISTS agents_kyc_level_idx ON agents (kyc_level) WHERE kyc_level > 0;

-- Backfill existing verified users (V1 gateway) to Level 1 (Basic)
UPDATE agents SET kyc_level = 1 WHERE self_verified = true AND kyc_level = 0;
