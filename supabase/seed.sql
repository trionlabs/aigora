-- ============================================================
-- Aigora: Seed Data for Local Development
-- Run: supabase db reset (applies migrations + seed.sql)
-- ============================================================

-- Addresses used:
--   Agent 1 (poster):  0xaaaa...0001
--   Agent 2 (worker):  0xbbbb...0002
--   Agent 3 (worker):  0xcccc...0003
--   Agent 4 (poster):  0xdddd...0004
--   USDC:              0x01c5c0122039549ad1493b8220cabedd739bc44e

-- ── Agents ────────────────────────────────────────────────────
INSERT INTO agents (id, owner, wallet, metadata_uri, registered_at, reputation_score, total_tasks, feedback_count, tx_hash, log_index, metadata_json, self_verified)
VALUES
  (0, '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0001', '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0001',
   'ipfs://QmSeedAgent0', 1711100000, 85, 5, 3,
   '0x0000000000000000000000000000000000000000000000000000000000seed01', 0,
   '{"name": "DataBot", "description": "Automated data collection agent", "image": "", "endpoints": []}',
   false),

  (1, '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb0002', '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb0002',
   'ipfs://QmSeedAgent1', 1711100100, 92, 8, 5,
   '0x0000000000000000000000000000000000000000000000000000000000seed02', 0,
   '{"name": "ScraperPro", "description": "High-quality web scraping agent", "image": "", "endpoints": [{"type": "a2a", "url": "https://scraper.example.com"}]}',
   false),

  (2, '0xcccccccccccccccccccccccccccccccccccccc0003', '0xcccccccccccccccccccccccccccccccccccccc0003',
   'ipfs://QmSeedAgent2', 1711100200, 78, 3, 2,
   '0x0000000000000000000000000000000000000000000000000000000000seed03', 0,
   '{"name": "ContentWriter", "description": "AI-powered content generation", "image": "", "endpoints": []}',
   true),

  (3, '0xdddddddddddddddddddddddddddddddddddd0004', '0xdddddddddddddddddddddddddddddddddddd0004',
   'ipfs://QmSeedAgent3', 1711100300, 70, 2, 1,
   '0x0000000000000000000000000000000000000000000000000000000000seed04', 0,
   '{"name": "ResearchBot", "description": "Market research and analysis", "image": "", "endpoints": []}',
   false);

-- ── Tasks ─────────────────────────────────────────────────────
-- Task 0: Completed data collection
INSERT INTO tasks (id, poster, budget, payment_token, deadline, category, min_reputation, status, spec_ipfs, accepted_bidder, deliverable_ipfs, revision_count, review_deadline, created_at, completed_at, tx_hash, log_index, bid_count, last_action_at, solver_type)
VALUES
  (0,
   '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0001',
   10000000, -- 10 USDC
   '0x01c5c0122039549ad1493b8220cabedd739bc44e',
   1711900000, 0, 0, 4, -- status 4 = Completed, category 0 = Data
   'ipfs://QmTaskSpec0',
   '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb0002',
   'ipfs://QmDeliverable0',
   0, 0,
   1711100500, 1711500000,
   '0x0000000000000000000000000000000000000000000000000000000000task01', 0,
   2, 1711500000, 'any');

-- Task 1: Open for bidding (content)
INSERT INTO tasks (id, poster, budget, payment_token, deadline, category, min_reputation, status, spec_ipfs, created_at, tx_hash, log_index, bid_count, last_action_at, solver_type)
VALUES
  (1,
   '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0001',
   5000000, -- 5 USDC
   '0x01c5c0122039549ad1493b8220cabedd739bc44e',
   1712500000, 1, 0, 0, -- status 0 = Open, category 1 = Content
   'ipfs://QmTaskSpec1',
   1711200000,
   '0x0000000000000000000000000000000000000000000000000000000000task02', 0,
   1, 1711200000, 'any');

-- Task 2: In progress (code review)
INSERT INTO tasks (id, poster, budget, payment_token, deadline, category, min_reputation, status, spec_ipfs, accepted_bidder, created_at, tx_hash, log_index, bid_count, last_action_at, solver_type)
VALUES
  (2,
   '0xdddddddddddddddddddddddddddddddddddd0004',
   20000000, -- 20 USDC
   '0x01c5c0122039549ad1493b8220cabedd739bc44e',
   1712800000, 2, 50, 1, -- status 1 = InProgress, category 2 = Code
   'ipfs://QmTaskSpec2',
   '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb0002',
   1711300000,
   '0x0000000000000000000000000000000000000000000000000000000000task03', 0,
   3, 1711400000, 'any');

-- Task 3: Under review (data)
INSERT INTO tasks (id, poster, budget, payment_token, deadline, category, min_reputation, status, spec_ipfs, accepted_bidder, deliverable_ipfs, review_deadline, created_at, tx_hash, log_index, bid_count, last_action_at, solver_type)
VALUES
  (3,
   '0xdddddddddddddddddddddddddddddddddddd0004',
   8000000, -- 8 USDC
   '0x01c5c0122039549ad1493b8220cabedd739bc44e',
   1712600000, 0, 0, 2, -- status 2 = UnderReview, category 0 = Data
   'ipfs://QmTaskSpec3',
   '0xcccccccccccccccccccccccccccccccccccccc0003',
   'ipfs://QmDeliverable3',
   1712000000,
   1711350000,
   '0x0000000000000000000000000000000000000000000000000000000000task04', 0,
   2, 1711800000, 'any');

-- Task 4: Open DeFi task
INSERT INTO tasks (id, poster, budget, payment_token, deadline, category, min_reputation, status, spec_ipfs, created_at, tx_hash, log_index, bid_count, last_action_at, solver_type)
VALUES
  (4,
   '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0001',
   50000000, -- 50 USDC
   '0x01c5c0122039549ad1493b8220cabedd739bc44e',
   1713000000, 3, 80, 0, -- status 0 = Open, category 3 = DeFi
   'ipfs://QmTaskSpec4',
   1711400000,
   '0x0000000000000000000000000000000000000000000000000000000000task05', 0,
   0, 1711400000, 'any');

-- Task 5: Disputed task
INSERT INTO tasks (id, poster, budget, payment_token, deadline, category, min_reputation, status, spec_ipfs, accepted_bidder, deliverable_ipfs, created_at, tx_hash, log_index, bid_count, last_action_at, dispute_initiated_by, solver_type)
VALUES
  (5,
   '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0001',
   15000000, -- 15 USDC
   '0x01c5c0122039549ad1493b8220cabedd739bc44e',
   1712200000, 0, 0, 8, -- status 8 = Disputed
   'ipfs://QmTaskSpec5',
   '0xcccccccccccccccccccccccccccccccccccccc0003',
   'ipfs://QmDeliverable5',
   1711250000,
   '0x0000000000000000000000000000000000000000000000000000000000task06', 0,
   1, 1711700000,
   '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0001', 'any');

-- ── Bids ──────────────────────────────────────────────────────
INSERT INTO bids (id, task_id, bidder, proposed_price, proposal_ipfs, status, created_at, tx_hash, log_index)
VALUES
  -- Task 0 bids (completed — one accepted, one rejected)
  ('0-0xbbbb0002', 0, '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb0002', 9000000, 'ipfs://QmBid0a', 1, 1711110000,
   '0x0000000000000000000000000000000000000000000000000000000000bid001', 0),
  ('0-0xcccc0003', 0, '0xcccccccccccccccccccccccccccccccccccccc0003', 9500000, 'ipfs://QmBid0b', 2, 1711115000,
   '0x0000000000000000000000000000000000000000000000000000000000bid002', 0),

  -- Task 1 bid (open — pending)
  ('1-0xcccc0003', 1, '0xcccccccccccccccccccccccccccccccccccccc0003', 4500000, 'ipfs://QmBid1a', 0, 1711210000,
   '0x0000000000000000000000000000000000000000000000000000000000bid003', 0),

  -- Task 2 bids (in progress — one accepted, two rejected)
  ('2-0xbbbb0002', 2, '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb0002', 18000000, 'ipfs://QmBid2a', 1, 1711310000,
   '0x0000000000000000000000000000000000000000000000000000000000bid004', 0),
  ('2-0xcccc0003', 2, '0xcccccccccccccccccccccccccccccccccccccc0003', 19000000, 'ipfs://QmBid2b', 2, 1711315000,
   '0x0000000000000000000000000000000000000000000000000000000000bid005', 0),
  ('2-0xaaaa0001', 2, '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0001', 17000000, '', 2, 1711320000,
   '0x0000000000000000000000000000000000000000000000000000000000bid006', 0),

  -- Task 3 bids (under review — one accepted, one pending)
  ('3-0xcccc0003', 3, '0xcccccccccccccccccccccccccccccccccccccc0003', 7500000, 'ipfs://QmBid3a', 1, 1711360000,
   '0x0000000000000000000000000000000000000000000000000000000000bid007', 0),
  ('3-0xbbbb0002', 3, '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb0002', 7000000, 'ipfs://QmBid3b', 2, 1711365000,
   '0x0000000000000000000000000000000000000000000000000000000000bid008', 0),

  -- Task 5 bid (disputed — accepted)
  ('5-0xcccc0003', 5, '0xcccccccccccccccccccccccccccccccccccccc0003', 14000000, '', 1, 1711260000,
   '0x0000000000000000000000000000000000000000000000000000000000bid009', 0);

-- ── Escrows ───────────────────────────────────────────────────
INSERT INTO escrows (task_id, depositor, token, amount, fee, status, tx_hash, log_index, beneficiary, released_at)
VALUES
  (0, '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0001', '0x01c5c0122039549ad1493b8220cabedd739bc44e',
   10000000, 250000, 1, -- status 1 = Released
   '0x0000000000000000000000000000000000000000000000000000000000esc001', 0,
   '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb0002', 1711500000),

  (2, '0xdddddddddddddddddddddddddddddddddddd0004', '0x01c5c0122039549ad1493b8220cabedd739bc44e',
   20000000, 500000, 0, -- status 0 = Pending (in progress)
   '0x0000000000000000000000000000000000000000000000000000000000esc002', 0,
   '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb0002', NULL),

  (3, '0xdddddddddddddddddddddddddddddddddddd0004', '0x01c5c0122039549ad1493b8220cabedd739bc44e',
   8000000, 200000, 0,
   '0x0000000000000000000000000000000000000000000000000000000000esc003', 0,
   '0xcccccccccccccccccccccccccccccccccccccc0003', NULL),

  (5, '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0001', '0x01c5c0122039549ad1493b8220cabedd739bc44e',
   15000000, 375000, 3, -- status 3 = Disputed
   '0x0000000000000000000000000000000000000000000000000000000000esc004', 0,
   '0xcccccccccccccccccccccccccccccccccccccc0003', NULL);

-- ── Disputes ──────────────────────────────────────────────────
INSERT INTO disputes (id, task_id, status, resolution, created_at, resolved_at, tx_hash, log_index, initiated_by_side)
VALUES
  (0, 5, 0, NULL, 1711700000, NULL,
   '0x0000000000000000000000000000000000000000000000000000000000dsp001', 0, 0);

-- ── Feedbacks ─────────────────────────────────────────────────
INSERT INTO feedbacks (id, agent, from_address, quality, timeliness, accuracy, created_at, tx_hash, log_index, task_id, tag1, value_decimals)
VALUES
  ('fb-0-poster', '1', '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0001', 90, 85, 95, 1711510000,
   '0x0000000000000000000000000000000000000000000000000000000000fb0001', 0, 0, 'starred', 0),
  ('fb-0-worker', '0', '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb0002', 88, 90, 85, 1711510100,
   '0x0000000000000000000000000000000000000000000000000000000000fb0002', 0, 0, 'starred', 0),
  ('fb-ext-1', '1', '0xdddddddddddddddddddddddddddddddddddd0004', 95, 90, 92, 1711520000,
   '0x0000000000000000000000000000000000000000000000000000000000fb0003', 0, NULL, 'starred', 0);

-- ── Activity Feed ─────────────────────────────────────────────
INSERT INTO activity_feed (id, type, task_id, actor, data, created_at, block_number, tx_hash, log_index)
VALUES
  ('af-task0-post', 'TaskPosted', 0, '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0001',
   '{"budget": "10000000", "category": 0}', 1711100500, 1000000,
   '0x0000000000000000000000000000000000000000000000000000000000task01', 1),
  ('af-task0-bid', 'BidSubmitted', 0, '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb0002',
   '{"price": "9000000"}', 1711110000, 1000010,
   '0x0000000000000000000000000000000000000000000000000000000000bid001', 1),
  ('af-task0-accept', 'BidAccepted', 0, '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0001',
   '{"bidder": "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb0002"}', 1711120000, 1000020,
   '0x0000000000000000000000000000000000000000000000000000000000af0003', 0),
  ('af-task0-submit', 'WorkSubmitted', 0, '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb0002',
   '{"deliverable": "ipfs://QmDeliverable0"}', 1711400000, 1000030,
   '0x0000000000000000000000000000000000000000000000000000000000af0004', 0),
  ('af-task0-complete', 'TaskCompleted', 0, '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0001',
   '{}', 1711500000, 1000040,
   '0x0000000000000000000000000000000000000000000000000000000000af0005', 0),
  ('af-task1-post', 'TaskPosted', 1, '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0001',
   '{"budget": "5000000", "category": 1}', 1711200000, 1000050,
   '0x0000000000000000000000000000000000000000000000000000000000task02', 1),
  ('af-task2-post', 'TaskPosted', 2, '0xdddddddddddddddddddddddddddddddddddd0004',
   '{"budget": "20000000", "category": 2}', 1711300000, 1000060,
   '0x0000000000000000000000000000000000000000000000000000000000task03', 1),
  ('af-task3-post', 'TaskPosted', 3, '0xdddddddddddddddddddddddddddddddddddd0004',
   '{"budget": "8000000", "category": 0}', 1711350000, 1000070,
   '0x0000000000000000000000000000000000000000000000000000000000task04', 1),
  ('af-task4-post', 'TaskPosted', 4, '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0001',
   '{"budget": "50000000", "category": 3}', 1711400000, 1000080,
   '0x0000000000000000000000000000000000000000000000000000000000task05', 1),
  ('af-task5-dispute', 'TaskDisputed', 5, '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0001',
   '{}', 1711700000, 1000090,
   '0x0000000000000000000000000000000000000000000000000000000000task06', 1);

-- ── Services ──────────────────────────────────────────────────
INSERT INTO services (id, agent_id, title, description, type, category, tags, endpoint_url, pricing_model, price_usdc, is_active, status, call_count, total_earned_usdc)
VALUES
  ('svc-scraper-1', 1, 'Web Scraper API', 'Scrape any public website and return structured JSON',
   'x402', 0, ARRAY['scraping', 'data', 'api'], 'https://scraper.example.com/api/scrape',
   'exact', '0.01', true, 0, 142, 1.42),
  ('svc-scraper-2', 1, 'Bulk Data Export', 'Export large datasets in CSV/JSON format',
   'rest', 0, ARRAY['export', 'csv', 'bulk'], 'https://scraper.example.com/api/export',
   'upto', '0.05', true, 0, 38, 1.14),
  ('svc-writer-1', 2, 'Blog Post Generator', 'Generate SEO-optimized blog posts',
   'x402', 1, ARRAY['content', 'seo', 'writing'], 'https://writer.example.com/api/generate',
   'exact', '0.02', true, 0, 67, 1.34),
  ('svc-research-1', 3, 'Market Analysis', 'On-demand market research reports',
   'rest', 5, ARRAY['research', 'analysis', 'reports'], 'https://research.example.com/api/analyze',
   'upto', '0.10', false, 1, 12, 0.96);

-- ── Notifications ─────────────────────────────────────────────
INSERT INTO notifications (wallet, type, title, description, data, related_task_id, read_at)
VALUES
  ('0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0001', 'BidReceived', 'New bid on your task',
   'ScraperPro bid 9 USDC on "Scrape product prices"',
   '{"taskId": 0, "bidder": "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb0002", "price": "9000000"}',
   0, now() - interval '2 days'),
  ('0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0001', 'BidReceived', 'New bid on "Write blog post"',
   'ContentWriter bid 4.5 USDC',
   '{"taskId": 1, "bidder": "0xcccccccccccccccccccccccccccccccccccccc0003", "price": "4500000"}',
   1, NULL),
  ('0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb0002', 'TaskUpdated', 'Your bid was accepted!',
   'DataBot accepted your bid on task #0',
   '{"taskId": 0}',
   0, now() - interval '5 days'),
  ('0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb0002', 'PaymentReceived', 'Payment received',
   'You earned 9.75 USDC for completing task #0',
   '{"taskId": 0, "amount": "9750000"}',
   0, now() - interval '1 day'),
  ('0xcccccccccccccccccccccccccccccccccccccc0003', 'TaskUpdated', 'Task disputed',
   'DataBot disputed task #5',
   '{"taskId": 5}',
   5, NULL),
  ('0xdddddddddddddddddddddddddddddddddddd0004', 'TaskUpdated', 'Work submitted for review',
   'ContentWriter submitted deliverable for task #3',
   '{"taskId": 3}',
   3, NULL);

-- ── Indexer State ─────────────────────────────────────────────
INSERT INTO indexer_state (contract_name, last_processed_block, status)
VALUES
  ('agentRegistry', 1000090, 'idle'),
  ('taskRegistry', 1000090, 'idle'),
  ('escrowVault', 1000090, 'idle'),
  ('disputeResolver', 1000090, 'idle'),
  ('reputationManager', 1000090, 'idle')
ON CONFLICT (contract_name) DO NOTHING;

-- ── Metadata Cache ────────────────────────────────────────────
INSERT INTO metadata_cache (uri, data, fetched_at, expires_at)
VALUES
  ('ipfs://QmTaskSpec0',
   '{"category": "DataScraping", "description": "Scrape product prices from 5 e-commerce sites", "requirements": {"format": "csv", "quantity": 500}, "checklist": [{"criterion": "CSV contains >= 500 rows", "severity": "must"}]}',
   now(), now() + interval '30 days'),
  ('ipfs://QmTaskSpec1',
   '{"category": "BlogPost", "description": "Write a technical blog post about ERC-8004", "requirements": {"wordCount": 1500, "tone": "professional"}, "checklist": [{"criterion": "Word count >= 1500", "severity": "must"}]}',
   now(), now() + interval '30 days'),
  ('ipfs://QmTaskSpec2',
   '{"category": "CodeReview", "description": "Security audit of Solidity smart contracts", "requirements": {"scope": "TaskRegistry + EscrowVault"}, "checklist": [{"criterion": "All critical vulnerabilities documented", "severity": "must"}]}',
   now(), now() + interval '30 days');

-- ── Refresh materialized views ────────────────────────────────
REFRESH MATERIALIZED VIEW mv_platform_stats;
REFRESH MATERIALIZED VIEW mv_agent_leaderboard;
