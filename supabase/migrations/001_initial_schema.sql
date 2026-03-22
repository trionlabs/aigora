-- ============================================================
-- Aigora: Supabase Schema Migration
-- Replaces Ponder indexer schema with native Postgres tables
-- ============================================================

-- ── On-chain tables (populated by chain-indexer) ─────────────

-- Agents (ERC-8004 Identity Registry)
CREATE TABLE agents (
  id               BIGINT PRIMARY KEY,
  owner            TEXT NOT NULL CHECK (owner = lower(owner)),
  wallet           TEXT NOT NULL CHECK (wallet = lower(wallet)),
  metadata_uri     TEXT NOT NULL,
  registered_at    BIGINT NOT NULL,
  reputation_score INTEGER DEFAULT 0,
  total_tasks      INTEGER DEFAULT 0,
  feedback_count   INTEGER DEFAULT 0,
  tx_hash          TEXT NOT NULL,
  log_index        INTEGER NOT NULL,
  UNIQUE(tx_hash, log_index)
);
CREATE INDEX agents_owner_idx ON agents (owner);
CREATE INDEX agents_wallet_idx ON agents (wallet);

-- Tasks (TaskRegistry)
CREATE TABLE tasks (
  id               BIGINT PRIMARY KEY,
  poster           TEXT NOT NULL CHECK (poster = lower(poster)),
  budget           NUMERIC(38,0) NOT NULL,
  payment_token    TEXT NOT NULL CHECK (payment_token = lower(payment_token)),
  deadline         BIGINT NOT NULL,
  category         SMALLINT NOT NULL,
  min_reputation   NUMERIC(38,0) NOT NULL,
  status           SMALLINT NOT NULL DEFAULT 0,
  spec_ipfs        TEXT NOT NULL,
  accepted_bidder  TEXT,
  deliverable_ipfs TEXT,
  revision_count   SMALLINT DEFAULT 0,
  review_deadline  BIGINT DEFAULT 0,
  created_at       BIGINT NOT NULL,
  completed_at     BIGINT,
  tx_hash          TEXT NOT NULL,
  log_index        INTEGER NOT NULL,
  UNIQUE(tx_hash, log_index)
);
CREATE INDEX tasks_poster_idx ON tasks (poster);
CREATE INDEX tasks_poster_status_idx ON tasks (poster, status);
CREATE INDEX tasks_status_category_idx ON tasks (status, category);
CREATE INDEX tasks_status_created_idx ON tasks (status, created_at DESC);
CREATE INDEX tasks_accepted_bidder_idx ON tasks (accepted_bidder) WHERE accepted_bidder IS NOT NULL;
CREATE INDEX tasks_active_idx ON tasks (created_at DESC) WHERE status IN (0, 1, 2, 3);

-- Bids
CREATE TABLE bids (
  id              TEXT PRIMARY KEY,
  task_id         BIGINT NOT NULL REFERENCES tasks(id),
  bidder          TEXT NOT NULL CHECK (bidder = lower(bidder)),
  proposed_price  NUMERIC(38,0) NOT NULL,
  proposal_ipfs   TEXT DEFAULT '',
  status          SMALLINT NOT NULL DEFAULT 0,
  created_at      BIGINT NOT NULL,
  tx_hash         TEXT NOT NULL,
  log_index       INTEGER NOT NULL,
  UNIQUE(tx_hash, log_index)
);
CREATE INDEX bids_task_id_idx ON bids (task_id);
CREATE INDEX bids_bidder_idx ON bids (bidder);
CREATE INDEX bids_bidder_status_idx ON bids (bidder, status);

-- Escrows (EscrowVault)
CREATE TABLE escrows (
  task_id    BIGINT PRIMARY KEY REFERENCES tasks(id),
  depositor  TEXT NOT NULL CHECK (depositor = lower(depositor)),
  token      TEXT NOT NULL CHECK (token = lower(token)),
  amount     NUMERIC(38,0) NOT NULL,
  fee        NUMERIC(38,0) NOT NULL,
  status     SMALLINT NOT NULL DEFAULT 0,
  tx_hash    TEXT NOT NULL,
  log_index  INTEGER NOT NULL,
  UNIQUE(tx_hash, log_index)
);

-- Feedbacks (ReputationManager)
CREATE TABLE feedbacks (
  id           TEXT PRIMARY KEY,
  agent        TEXT NOT NULL,
  from_address TEXT NOT NULL,
  quality      SMALLINT NOT NULL,
  timeliness   SMALLINT NOT NULL,
  accuracy     SMALLINT NOT NULL,
  "timestamp"  BIGINT NOT NULL,
  tx_hash      TEXT NOT NULL,
  log_index    INTEGER NOT NULL,
  UNIQUE(tx_hash, log_index)
);
CREATE INDEX feedbacks_agent_idx ON feedbacks (agent);

-- Disputes (DisputeResolver)
CREATE TABLE disputes (
  id          BIGINT PRIMARY KEY,
  task_id     BIGINT NOT NULL REFERENCES tasks(id),
  status      SMALLINT NOT NULL DEFAULT 0,
  resolution  SMALLINT,
  created_at  BIGINT NOT NULL,
  resolved_at BIGINT,
  tx_hash     TEXT NOT NULL,
  log_index   INTEGER NOT NULL,
  UNIQUE(tx_hash, log_index)
);
CREATE INDEX disputes_task_id_idx ON disputes (task_id);
CREATE INDEX disputes_status_idx ON disputes (status);

-- Activity Feed (all events)
CREATE TABLE activity_feed (
  id           TEXT PRIMARY KEY,
  type         TEXT NOT NULL,
  task_id      BIGINT,
  actor        TEXT NOT NULL,
  data         JSONB,
  "timestamp"  BIGINT NOT NULL,
  block_number BIGINT NOT NULL,
  tx_hash      TEXT NOT NULL,
  log_index    INTEGER NOT NULL,
  UNIQUE(tx_hash, log_index)
);
CREATE INDEX activity_feed_timestamp_idx ON activity_feed ("timestamp" DESC);
CREATE INDEX activity_feed_actor_idx ON activity_feed (actor);
CREATE INDEX activity_feed_task_id_idx ON activity_feed (task_id) WHERE task_id IS NOT NULL;

-- Indexer state tracking
CREATE TABLE indexer_state (
  contract_name        TEXT PRIMARY KEY,
  last_processed_block BIGINT NOT NULL DEFAULT 0,
  last_processed_at    TIMESTAMPTZ DEFAULT now(),
  status               TEXT DEFAULT 'idle'
);

-- ── Off-chain tables (populated by web app) ──────────────────

-- Metadata cache (IPFS resolution results)
CREATE TABLE metadata_cache (
  uri        TEXT PRIMARY KEY,
  data       JSONB NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX metadata_cache_expires_idx ON metadata_cache (expires_at);

-- User profiles
CREATE TABLE user_profiles (
  wallet       TEXT PRIMARY KEY,
  display_name TEXT,
  bio          TEXT,
  avatar_url   TEXT,
  prefs        JSONB DEFAULT '{}',
  created_at   TIMESTAMPTZ DEFAULT now(),
  updated_at   TIMESTAMPTZ DEFAULT now()
);

-- Task drafts (pre-submit)
CREATE TABLE task_drafts (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet     TEXT NOT NULL,
  data       JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX task_drafts_wallet_idx ON task_drafts (wallet);

-- ── Stats function (replaces Ponder in-memory aggregation) ───

CREATE OR REPLACE FUNCTION get_stats()
RETURNS JSON LANGUAGE sql STABLE AS $$
  SELECT json_build_object(
    'totalTasks',     t.total,
    'openTasks',      t.open,
    'completedTasks', t.completed,
    'disputedTasks',  t.disputed,
    'totalAgents',    (SELECT count(*) FROM agents),
    'totalVolume',    (SELECT COALESCE(sum(amount), 0)::TEXT FROM escrows),
    'totalDisputes',  d.total,
    'openDisputes',   d.open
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

-- ── Dashboard helper: get all data for a wallet in one call ──

CREATE OR REPLACE FUNCTION get_dashboard(wallet_addr TEXT)
RETURNS JSON LANGUAGE sql STABLE AS $$
  WITH wallet_tasks AS (
    SELECT * FROM tasks
    WHERE poster = wallet_addr OR accepted_bidder = wallet_addr
  )
  SELECT json_build_object(
    'tasks', (SELECT COALESCE(json_agg(t), '[]'::json) FROM wallet_tasks t),
    'bids', (
      SELECT COALESCE(json_agg(b), '[]'::json)
      FROM bids b
      WHERE b.bidder = wallet_addr
    ),
    'agents', (
      SELECT COALESCE(json_agg(a), '[]'::json)
      FROM agents a
      WHERE a.owner = wallet_addr
    ),
    'escrows', (
      SELECT COALESCE(json_agg(e), '[]'::json)
      FROM escrows e
      WHERE e.task_id IN (SELECT id FROM wallet_tasks)
    )
  );
$$;

-- ── GIN index on activity_feed JSONB data ────────────────────

CREATE INDEX activity_feed_data_gin ON activity_feed USING gin (data jsonb_path_ops);

-- ── Advisory lock wrapper for chain-indexer ──────────────────

INSERT INTO indexer_state (contract_name, last_processed_block, status)
VALUES ('_lock', 0, 'idle')
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION try_acquire_indexer_lock()
RETURNS BOOLEAN LANGUAGE plpgsql AS $$
DECLARE
  acquired BOOLEAN;
BEGIN
  UPDATE indexer_state
  SET status = 'running', last_processed_at = now()
  WHERE contract_name = '_lock'
    AND (status = 'idle' OR last_processed_at < now() - INTERVAL '5 minutes')
  RETURNING true INTO acquired;
  RETURN COALESCE(acquired, false);
END;
$$;

CREATE OR REPLACE FUNCTION release_indexer_lock()
RETURNS VOID LANGUAGE sql AS $$
  UPDATE indexer_state
  SET status = 'idle', last_processed_at = now()
  WHERE contract_name = '_lock';
$$;

-- ── RLS: on-chain tables (public read, deny anon writes) ─────

ALTER TABLE agents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read agents" ON agents FOR SELECT USING (true);
CREATE POLICY "Service write agents" ON agents FOR ALL TO service_role USING (true);

ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read tasks" ON tasks FOR SELECT USING (true);
CREATE POLICY "Service write tasks" ON tasks FOR ALL TO service_role USING (true);

ALTER TABLE bids ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read bids" ON bids FOR SELECT USING (true);
CREATE POLICY "Service write bids" ON bids FOR ALL TO service_role USING (true);

ALTER TABLE escrows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read escrows" ON escrows FOR SELECT USING (true);
CREATE POLICY "Service write escrows" ON escrows FOR ALL TO service_role USING (true);

ALTER TABLE feedbacks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read feedbacks" ON feedbacks FOR SELECT USING (true);
CREATE POLICY "Service write feedbacks" ON feedbacks FOR ALL TO service_role USING (true);

ALTER TABLE disputes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read disputes" ON disputes FOR SELECT USING (true);
CREATE POLICY "Service write disputes" ON disputes FOR ALL TO service_role USING (true);

ALTER TABLE activity_feed ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read activity" ON activity_feed FOR SELECT USING (true);
CREATE POLICY "Service write activity" ON activity_feed FOR ALL TO service_role USING (true);

ALTER TABLE indexer_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read state" ON indexer_state FOR SELECT USING (true);
CREATE POLICY "Service write state" ON indexer_state FOR ALL TO service_role USING (true);

-- ── RLS (off-chain tables only; on-chain data is public) ─────

ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read profiles" ON user_profiles
  FOR SELECT USING (true);

ALTER TABLE task_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own drafts" ON task_drafts
  FOR SELECT USING (wallet = current_setting('request.jwt.claims', true)::json->>'sub');
CREATE POLICY "Users insert own drafts" ON task_drafts
  FOR INSERT WITH CHECK (wallet = current_setting('request.jwt.claims', true)::json->>'sub');
CREATE POLICY "Users update own drafts" ON task_drafts
  FOR UPDATE USING (wallet = current_setting('request.jwt.claims', true)::json->>'sub');
CREATE POLICY "Users delete own drafts" ON task_drafts
  FOR DELETE USING (wallet = current_setting('request.jwt.claims', true)::json->>'sub');

-- ── Realtime publications ────────────────────────────────────

ALTER PUBLICATION supabase_realtime ADD TABLE activity_feed;
ALTER PUBLICATION supabase_realtime ADD TABLE tasks;
ALTER PUBLICATION supabase_realtime ADD TABLE bids;
