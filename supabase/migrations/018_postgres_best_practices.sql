-- ============================================================
-- Migration 018: Postgres Best Practices Audit Fixes
-- Addresses: missing indexes, N+1 patterns, covering indexes,
--            x402 payment validation, metadata_cache cleanup
-- ============================================================

-- ── 1. Missing Indexes (query-missing-indexes) ───────────────

-- fetchTasks with no status filter does ORDER BY created_at DESC.
-- tasks_active_idx only covers status IN (0,1,2,3) — full listing needs this:
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tasks_created
  ON tasks (created_at DESC);

-- fetchTasks with category filter needs sort by created_at:
-- tasks_status_category_idx is (status, category) — no created_at.
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tasks_category_created
  ON tasks (category, created_at DESC);

-- fetchBidsForTasks: IN(task_ids) ORDER BY created_at DESC
-- Composite index avoids per-task filesort after index scan:
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_bids_task_created
  ON bids (task_id, created_at DESC);

-- fetchX402PaymentsByService: eq(service_id) ORDER BY created_at DESC
-- Existing idx_x402_service only has (service_id), sort needs filesort:
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_x402_service_created
  ON x402_payments (service_id, created_at DESC);

-- ── 2. Covering Index for Task Listing (query-covering-indexes) ──

-- The main task browse query selects poster, budget, category, spec_ipfs, status.
-- A covering index avoids heap lookups (index-only scan):
DROP INDEX IF EXISTS idx_tasks_browse;
CREATE INDEX IF NOT EXISTS idx_tasks_browse
  ON tasks (status, created_at DESC)
  INCLUDE (poster, budget, category, spec_ipfs, solver_type, accepted_bidder);

-- ── 3. x402 Payment Validation (security fix — Vuln 1) ────────

-- DB-level guard: amount_raw must not exceed the service's declared price.
-- Even if application layer is bypassed, DB rejects inflated amounts.
-- price_usdc is in dollars (NUMERIC(18,6)), amount_raw is micro-USDC (BIGINT).
-- Allow 1% tolerance for rounding.
CREATE OR REPLACE FUNCTION check_x402_amount()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  declared_price NUMERIC;
  max_raw BIGINT;
BEGIN
  -- Only validate paid calls (status=1, amount_raw > 0)
  IF NEW.status = 1 AND NEW.amount_raw > 0 THEN
    SELECT price_usdc INTO declared_price
    FROM services
    WHERE id = NEW.service_id;

    IF declared_price IS NOT NULL AND declared_price > 0 THEN
      max_raw := CEIL(declared_price * 1010000); -- price * 1e6 + 1% tolerance
      IF NEW.amount_raw > max_raw THEN
        RAISE EXCEPTION 'amount_raw (%) exceeds service declared price (% USDC)',
          NEW.amount_raw, declared_price;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_x402_amount_check ON x402_payments;
CREATE TRIGGER trg_x402_amount_check
  BEFORE INSERT ON x402_payments
  FOR EACH ROW EXECUTE FUNCTION check_x402_amount();

-- ── 4. Metadata Cache Cleanup (schema-partitioning / maintenance) ──

-- Scheduled cleanup function — call via pg_cron or Edge Function.
-- Deletes expired rows to prevent unbounded table growth.
CREATE OR REPLACE FUNCTION cleanup_metadata_cache()
RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM metadata_cache
  WHERE expires_at < NOW() - INTERVAL '1 hour';
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

-- Restrict to service_role only
REVOKE EXECUTE ON FUNCTION cleanup_metadata_cache() FROM PUBLIC;
