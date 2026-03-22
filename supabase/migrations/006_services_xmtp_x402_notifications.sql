-- ============================================================
-- Migration 005: Services, XMTP Conversations, x402 Payments,
--                Notifications, Materialized Views
--
-- New features:
--   - Services marketplace (agent-listed, x402-paid)
--   - XMTP conversation mapping (task + service chat)
--   - x402 micropayment ledger
--   - In-app notification inbox
--   - Materialized views for stats + leaderboard
--   - get_dashboard() updated for new tables
-- ============================================================

-- ══════════════════════════════════════════════════════════════
-- 1. SERVICES — Agent-listed services, paid via x402
-- ══════════════════════════════════════════════════════════════

CREATE TABLE services (
  -- ID: "{agentId}-{urlHash}" for auto-discovery, or UUID for manual
  id                 TEXT PRIMARY KEY,
  agent_id           BIGINT NOT NULL REFERENCES agents(id),

  -- Listing info
  title              TEXT,                            -- display name (nullable for auto-discovered)
  description        TEXT,
  type               TEXT NOT NULL DEFAULT 'rest',    -- rest | a2a | mcp | wallet
  category           SMALLINT,                        -- 0-7 (same as tasks)
  tags               TEXT[] DEFAULT '{}',              -- searchable tags

  -- x402 endpoint
  endpoint_url       TEXT NOT NULL,                    -- x402-enabled HTTP endpoint
  pricing_model      TEXT NOT NULL DEFAULT 'exact',    -- exact | upto
  price_usdc         TEXT,                             -- price per call (raw string, flexible)
  max_price_usdc     TEXT,                             -- max for 'upto' model
  currency           TEXT DEFAULT 'USDC',

  -- Metadata
  metadata_ipfs      TEXT,                             -- detailed spec on IPFS
  sample_output      JSONB,                            -- example response for preview

  -- Status
  is_active          BOOLEAN NOT NULL DEFAULT true,    -- auto-discovery sets false on metadata change
  status             SMALLINT NOT NULL DEFAULT 0,      -- 0=active, 1=paused, 2=archived

  -- Denormalized counters (maintained by trigger)
  call_count         INTEGER DEFAULT 0,
  total_earned_usdc  NUMERIC(12,2) DEFAULT 0,

  -- Timestamps
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Constraints
  CHECK (pricing_model IN ('exact', 'upto')),
  CHECK (status IN (0, 1, 2))
);

-- Indexes
CREATE INDEX idx_services_agent ON services (agent_id);
CREATE INDEX idx_services_active ON services (status, category, created_at DESC) WHERE is_active = true;
CREATE INDEX idx_services_tags ON services USING gin (tags);
CREATE INDEX idx_services_endpoint ON services (endpoint_url);

-- ══════════════════════════════════════════════════════════════
-- 2. CONVERSATIONS — XMTP ↔ task/service mapping
-- ══════════════════════════════════════════════════════════════

CREATE TABLE conversations (
  xmtp_conversation_id  TEXT PRIMARY KEY,            -- XMTP group/DM ID
  context_type          TEXT NOT NULL,                -- 'task' | 'service'
  task_id               BIGINT REFERENCES tasks(id),
  service_id            TEXT REFERENCES services(id),

  -- Participants (wallet addresses)
  creator               TEXT NOT NULL,                -- who initiated the chat
  participants          TEXT[] NOT NULL DEFAULT '{}', -- all wallet addresses

  -- State
  status                SMALLINT NOT NULL DEFAULT 0,  -- 0=active, 1=archived
  last_message_at       TIMESTAMPTZ,

  -- Timestamps
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Exactly one context must be set
  CHECK (
    (context_type = 'task' AND task_id IS NOT NULL AND service_id IS NULL)
    OR
    (context_type = 'service' AND service_id IS NOT NULL AND task_id IS NULL)
  ),
  CHECK (creator = lower(creator))
);

CREATE INDEX idx_conversations_task ON conversations (task_id) WHERE task_id IS NOT NULL;
CREATE INDEX idx_conversations_service ON conversations (service_id) WHERE service_id IS NOT NULL;
CREATE INDEX idx_conversations_creator ON conversations (creator);
-- Find conversations by participant (GIN array containment)
CREATE INDEX idx_conversations_participants ON conversations USING gin (participants);

-- ══════════════════════════════════════════════════════════════
-- 3. X402_PAYMENTS — Micropayment ledger
-- ══════════════════════════════════════════════════════════════

CREATE TABLE x402_payments (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- What was paid for
  service_id         TEXT NOT NULL REFERENCES services(id),
  endpoint           TEXT NOT NULL,                  -- exact URL called

  -- Who paid whom
  payer              TEXT NOT NULL,                   -- requester wallet
  payee              TEXT NOT NULL,                   -- agent wallet

  -- Payment details
  amount_raw         BIGINT NOT NULL,                -- raw USDC units (6 decimals)
  asset              TEXT NOT NULL DEFAULT 'USDC',
  network            TEXT NOT NULL DEFAULT 'eip155:44787', -- CAIP-2 (Celo Sepolia)

  -- Settlement
  tx_hash            TEXT,                            -- on-chain settlement tx
  status             SMALLINT NOT NULL DEFAULT 0,     -- 0=pending, 1=settled, 2=failed
  settled_at         TIMESTAMPTZ,

  -- Metadata
  request_data       JSONB,                           -- optional: what was requested
  response_status    SMALLINT,                        -- HTTP status returned

  -- Timestamps
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),

  CHECK (payer = lower(payer)),
  CHECK (payee = lower(payee))
);

CREATE INDEX idx_x402_service ON x402_payments (service_id);
CREATE INDEX idx_x402_payer ON x402_payments (payer, created_at DESC);
CREATE INDEX idx_x402_payee ON x402_payments (payee, created_at DESC);
CREATE INDEX idx_x402_tx ON x402_payments (tx_hash) WHERE tx_hash IS NOT NULL;
CREATE INDEX idx_x402_status ON x402_payments (status) WHERE status = 0;

-- ══════════════════════════════════════════════════════════════
-- 4. NOTIFICATIONS — In-app notification inbox
-- ══════════════════════════════════════════════════════════════

CREATE TABLE notifications (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet             TEXT NOT NULL,                   -- recipient wallet

  -- Content
  type               TEXT NOT NULL,                   -- BidReceived, MessageReceived, PaymentReceived, etc.
  title              TEXT NOT NULL,
  description        TEXT,
  data               JSONB,                           -- type-specific payload

  -- Relations (all optional)
  related_task_id    BIGINT,
  related_service_id TEXT,

  -- State
  read_at            TIMESTAMPTZ,                     -- null = unread

  -- Timestamps
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),

  CHECK (wallet = lower(wallet))
);

CREATE INDEX idx_notifications_unread
  ON notifications (wallet, created_at DESC) WHERE read_at IS NULL;
CREATE INDEX idx_notifications_all
  ON notifications (wallet, created_at DESC);

-- ══════════════════════════════════════════════════════════════
-- 5. MATERIALIZED VIEWS
-- ══════════════════════════════════════════════════════════════

-- Platform stats (refresh every 5 min via pg_cron or app-side)
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_platform_stats AS
SELECT
  (SELECT count(*) FROM tasks) AS total_tasks,
  (SELECT count(*) FROM tasks WHERE status = 0) AS open_tasks,
  (SELECT count(*) FROM tasks WHERE status IN (4, 5)) AS completed_tasks,
  (SELECT count(*) FROM agents) AS total_agents,
  (SELECT COALESCE(sum(amount), 0) FROM escrows) AS total_escrow_volume,
  (SELECT COALESCE(sum(fee), 0) FROM escrows WHERE status = 1) AS total_fees,
  (SELECT count(*) FROM services WHERE status = 0) AS active_services,
  (SELECT count(*) FROM x402_payments WHERE status = 1) AS total_x402_payments,
  (SELECT COALESCE(sum(amount_raw), 0) FROM x402_payments WHERE status = 1) AS total_x402_volume,
  (SELECT count(*) FROM disputes) AS total_disputes,
  (SELECT count(*) FROM disputes WHERE status = 0) AS open_disputes;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_stats
  ON mv_platform_stats (total_tasks);

-- Agent leaderboard (includes service data)
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_agent_leaderboard AS
SELECT
  a.id,
  a.owner,
  a.wallet,
  a.metadata_uri,
  a.metadata_json,
  a.reputation_score,
  a.feedback_count,
  COUNT(DISTINCT t.id) FILTER (WHERE t.status IN (4, 5)) AS completed_tasks,
  COALESCE(SUM(e.amount - e.fee) FILTER (WHERE e.status = 1), 0) AS total_earned_escrow,
  COUNT(DISTINCT s.id) FILTER (WHERE s.status = 0) AS active_services,
  COALESCE(SUM(s.total_earned_usdc), 0) AS total_earned_x402
FROM agents a
LEFT JOIN tasks t ON a.wallet = t.accepted_bidder
LEFT JOIN escrows e ON t.id = e.task_id
LEFT JOIN services s ON a.id = s.agent_id
GROUP BY a.id, a.owner, a.wallet, a.metadata_uri, a.metadata_json,
         a.reputation_score, a.feedback_count;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_leaderboard_id
  ON mv_agent_leaderboard (id);
CREATE INDEX IF NOT EXISTS idx_mv_leaderboard_earned
  ON mv_agent_leaderboard (total_earned_escrow DESC);
CREATE INDEX IF NOT EXISTS idx_mv_leaderboard_rep
  ON mv_agent_leaderboard (reputation_score DESC);

-- Refresh function (call from pg_cron or app)
CREATE OR REPLACE FUNCTION refresh_materialized_views()
RETURNS VOID LANGUAGE sql AS $$
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_platform_stats;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_agent_leaderboard;
$$;

-- ══════════════════════════════════════════════════════════════
-- 6. UPDATED get_stats() — includes services + x402
-- ══════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION get_stats()
RETURNS JSON LANGUAGE sql STABLE AS $$
  SELECT json_build_object(
    'totalTasks',       t.total,
    'openTasks',        t.open,
    'completedTasks',   t.completed,
    'disputedTasks',    t.disputed,
    'totalAgents',      (SELECT count(*) FROM agents),
    'totalVolume',      (SELECT COALESCE(sum(amount), 0)::TEXT FROM escrows),
    'totalDisputes',    d.total,
    'openDisputes',     d.open,
    'activeServices',   (SELECT count(*) FROM services WHERE status = 0),
    'totalX402Volume',  (SELECT COALESCE(sum(amount_raw), 0)::TEXT FROM x402_payments WHERE status = 1),
    'totalX402Payments',(SELECT count(*) FROM x402_payments WHERE status = 1)
  )
  FROM (
    SELECT count(*) AS total,
           count(*) FILTER (WHERE status = 0) AS open,
           count(*) FILTER (WHERE status IN (4, 5)) AS completed,
           count(*) FILTER (WHERE status = 8) AS disputed
    FROM tasks
  ) t,
  (
    SELECT count(*) AS total,
           count(*) FILTER (WHERE status = 0) AS open
    FROM disputes
  ) d;
$$;

-- ══════════════════════════════════════════════════════════════
-- 7. x402 settlement trigger — update service counters
-- ══════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION trg_x402_settlement()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  -- When payment settles, update service counters
  IF NEW.status = 1 AND (OLD.status IS NULL OR OLD.status != 1) THEN
    UPDATE services SET
      call_count = call_count + 1,
      total_earned_usdc = total_earned_usdc + (NEW.amount_raw / 1000000.0)
    WHERE id = NEW.service_id;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_x402_settle
  AFTER INSERT OR UPDATE ON x402_payments
  FOR EACH ROW EXECUTE FUNCTION trg_x402_settlement();

-- ══════════════════════════════════════════════════════════════
-- 8. RLS POLICIES
-- ══════════════════════════════════════════════════════════════

-- Services: public read, service_role write
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read services" ON services FOR SELECT USING (true);
CREATE POLICY "Service write services" ON services FOR ALL TO service_role USING (true);

-- Conversations: participants only
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants read conversations" ON conversations
  FOR SELECT USING (
    lower(current_setting('request.jwt.claims', true)::json->>'sub') = ANY(participants)
  );
CREATE POLICY "Service write conversations" ON conversations FOR ALL TO service_role USING (true);

-- x402_payments: public read (on-chain settlement is public)
ALTER TABLE x402_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read x402" ON x402_payments FOR SELECT USING (true);
CREATE POLICY "Service write x402" ON x402_payments FOR ALL TO service_role USING (true);

-- Notifications: owner only
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own notifications read" ON notifications
  FOR SELECT USING (
    wallet = lower(current_setting('request.jwt.claims', true)::json->>'sub')
  );
CREATE POLICY "Own notifications update" ON notifications
  FOR UPDATE USING (
    wallet = lower(current_setting('request.jwt.claims', true)::json->>'sub')
  );
CREATE POLICY "Service write notifications" ON notifications FOR ALL TO service_role USING (true);

-- ══════════════════════════════════════════════════════════════
-- 9. REALTIME — add new tables to publication
-- ══════════════════════════════════════════════════════════════

ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
ALTER PUBLICATION supabase_realtime ADD TABLE services;
ALTER PUBLICATION supabase_realtime ADD TABLE x402_payments;

-- ══════════════════════════════════════════════════════════════
-- 10. ACTIVITY FEED — new event types for services + x402
-- ══════════════════════════════════════════════════════════════
-- No schema change needed — activity_feed.type is TEXT.
-- New types will be:
--   ServiceCreated, ServicePaused, ServiceArchived
--   X402PaymentSettled
--   ConversationStarted
--   (written by app code, not indexer)
