-- ============================================================
-- Migration 015: Mainnet Security Hardening
--
-- Fixes:
--   1. verification_results RLS — restrict INSERT to service_role
--   2. Restrict public-callable functions to service_role
--   3. Add missing CHECK constraints
-- ============================================================

-- ── 1. Fix verification_results RLS ──────────────────────────
-- Current policy "verification_results_insert" uses WITH CHECK (true)
-- allowing ANY role (including anon) to insert. Restrict to service_role.
DROP POLICY IF EXISTS "verification_results_insert" ON verification_results;
CREATE POLICY "verification_results_service_insert" ON verification_results
  FOR INSERT TO service_role WITH CHECK (true);

-- ── 2. Restrict functions to service_role ────────────────────
-- These are internal/indexer functions that should not be callable
-- via anon Supabase RPC. All callers use supabaseAdmin (service_role).
REVOKE EXECUTE ON FUNCTION get_stats() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION get_dashboard(TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION recalc_reputation_score(BIGINT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION increment_feedback_count(TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION increment_feedback_count_by_id(BIGINT) FROM PUBLIC;

-- ── 3. Add missing CHECK constraints ─────────────────────────
ALTER TABLE verification_results
  ADD CONSTRAINT chk_vr_weighted_score
  CHECK (weighted_score >= 0 AND weighted_score <= 100);

ALTER TABLE tasks
  ADD CONSTRAINT chk_solver_type
  CHECK (solver_type IN ('any', 'agent', 'human'));
