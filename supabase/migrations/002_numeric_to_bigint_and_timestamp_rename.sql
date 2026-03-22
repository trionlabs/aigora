-- ============================================================
-- Migration 002: NUMERIC(38,0) → BIGINT + rename reserved "timestamp" columns
-- USDC max supply ~40B = 4×10^16 raw units. BIGINT max 9.2×10^18 — sufficient.
-- BIGINT is 2-3x faster for comparisons/aggregations than NUMERIC.
-- ============================================================

-- ── 011c: NUMERIC(38,0) → BIGINT ─────────────────────────────

ALTER TABLE tasks ALTER COLUMN budget TYPE BIGINT USING budget::BIGINT;
ALTER TABLE tasks ALTER COLUMN min_reputation TYPE BIGINT USING min_reputation::BIGINT;

ALTER TABLE bids ALTER COLUMN proposed_price TYPE BIGINT USING proposed_price::BIGINT;

ALTER TABLE escrows ALTER COLUMN amount TYPE BIGINT USING amount::BIGINT;
ALTER TABLE escrows ALTER COLUMN fee TYPE BIGINT USING fee::BIGINT;

-- ── 011d: Rename reserved word "timestamp" → created_at ──────

ALTER TABLE feedbacks RENAME COLUMN "timestamp" TO created_at;
ALTER TABLE activity_feed RENAME COLUMN "timestamp" TO created_at;

-- Recreate index with new column name
DROP INDEX IF EXISTS activity_feed_timestamp_idx;
CREATE INDEX activity_feed_created_at_idx ON activity_feed (created_at DESC);
