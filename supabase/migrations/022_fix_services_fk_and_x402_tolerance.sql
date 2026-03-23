-- ============================================================
-- Migration 022: Fix services FK + X402 micro-price tolerance
--
-- Bug 6:  Migration 017 dropped services → agents FK when agents
--         got a composite PK (chain_id, id) but never recreated it.
--         This restores referential integrity.
--
-- Bug 12: check_x402_amount() used CEIL(declared_price * 1010000)
--         which collapses to ~100% tolerance for sub-cent prices
--         (e.g. $0.001 → max_raw = 1010 instead of 1010 + 1).
--         New formula: base + GREATEST(1% of base, 1 raw unit).
-- ============================================================

-- ── Bug 6: Restore services → agents FK (dropped in 017) ───────

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'services_agent_fk'
      AND table_name = 'services'
  ) THEN
    ALTER TABLE services
      ADD CONSTRAINT services_agent_fk
      FOREIGN KEY (chain_id, agent_id) REFERENCES agents(chain_id, id);
  END IF;
END;
$$;

-- ── Bug 12: Fix X402 price tolerance for micro-amounts ──────────
-- Previous: CEIL(declared_price * 1010000) gives ~100% tolerance
--           for sub-cent prices (e.g. $0.001 × 1010000 = 1010,
--           but base is only 1000 raw units → 1% should be 10).
-- Fixed:    base_raw + GREATEST(1% of base_raw, 1 raw unit)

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
      -- Convert to raw units (6 decimals) + 1% tolerance with minimum 1 unit floor
      max_raw := (declared_price * 1000000)::BIGINT
               + GREATEST(CEIL(declared_price * 10000)::BIGINT, 1);

      IF NEW.amount_raw > max_raw THEN
        RAISE EXCEPTION 'x402 payment amount_raw (%) exceeds declared price tolerance (%)',
          NEW.amount_raw, max_raw;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Trigger already exists from 018 — OR REPLACE on the function is sufficient.
-- No need to recreate the trigger since it references the function by name.
