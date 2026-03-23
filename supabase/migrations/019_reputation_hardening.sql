-- ══════════════════════════════════════════════════════════════
-- 019: Reputation Hardening
--
-- 1. Minimum 3 feedbacks for non-zero reputation score
-- 2. task-verification feedback weighted 2x (real Aigora completions)
-- ══════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION recalc_reputation_score(p_agent_id BIGINT)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  fb_count INTEGER;
  weighted_avg NUMERIC;
BEGIN
  -- Count feedbacks with positive quality
  SELECT COUNT(*) INTO fb_count
  FROM feedbacks
  WHERE agent = p_agent_id::TEXT AND quality > 0;

  -- Require minimum 3 feedbacks for a non-zero score.
  -- Prevents single sybil feedback from creating reputation.
  IF fb_count < 3 THEN
    UPDATE agents SET reputation_score = 0 WHERE id = p_agent_id;
    RETURN;
  END IF;

  -- Weighted average: task-verification feedback counts 2x.
  -- This ensures reputation reflects real Aigora task completions
  -- more than arbitrary giveFeedback calls.
  SELECT COALESCE(
    SUM(quality * w) / NULLIF(SUM(w), 0),
    0
  )::INTEGER INTO weighted_avg
  FROM (
    SELECT
      quality,
      CASE WHEN tag1 = 'task-verification' THEN 2.0 ELSE 1.0 END AS w
    FROM feedbacks
    WHERE agent = p_agent_id::TEXT AND quality > 0
  ) sub;

  UPDATE agents SET reputation_score = weighted_avg WHERE id = p_agent_id;
END;
$$;
