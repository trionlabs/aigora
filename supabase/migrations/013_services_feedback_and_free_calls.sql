-- 013: Fix free call counting + add reputation score recalc RPC
-- Part of: services x402 & ERC-8004 reputation integration

-- ══════════════════════════════════════════════════════════════
-- 1. Fix trg_x402_settlement — count ALL calls, not just paid
-- ══════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION trg_x402_settlement()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 1 THEN
      UPDATE services SET
        call_count = call_count + 1,
        total_earned_usdc = total_earned_usdc + (NEW.amount_raw / 1000000.0)
      WHERE id = NEW.service_id;
    ELSE
      UPDATE services SET call_count = call_count + 1
      WHERE id = NEW.service_id;
    END IF;
  ELSIF TG_OP = 'UPDATE' AND NEW.status = 1 AND OLD.status != 1 THEN
    UPDATE services SET
      call_count = call_count + 1,
      total_earned_usdc = total_earned_usdc + (NEW.amount_raw / 1000000.0)
    WHERE id = NEW.service_id;
  END IF;
  RETURN NULL;
END;
$$;

-- ══════════════════════════════════════════════════════════════
-- 2. Add recalc_reputation_score RPC for chain-indexer
-- ══════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION recalc_reputation_score(p_agent_id BIGINT)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  UPDATE agents SET reputation_score = (
    SELECT COALESCE(AVG(quality), 0)::INTEGER
    FROM feedbacks
    WHERE agent = p_agent_id::TEXT AND quality > 0
  )
  WHERE id = p_agent_id;
END;
$$;
