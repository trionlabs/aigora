import { AigoraClient } from "@aigora/sdk";
import { loadConfig, sleep, onShutdown } from "@aigora/agent-shared";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const POLL_INTERVAL = 60_000; // 60 seconds
const BATCH_LIMIT = 10; // Max actions per category per poll cycle
let running = true;

async function main() {
  // Fail fast if private key is missing
  if (!process.env.KEEPER_PRIVATE_KEY) {
    throw new Error("KEEPER_PRIVATE_KEY environment variable is required");
  }

  const config = loadConfig("KEEPER_PRIVATE_KEY");
  const client = new AigoraClient(config);
  console.log(`[keeper] Initialized: ${client.address}`);

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseKey) {
    throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
  });

  onShutdown("keeper", () => {
    running = false;
  });

  // Cache dispute timeout (read once, refresh on error)
  // -1 = not yet fetched; contract enforces minimum 86400
  let disputeTimeoutSec = -1;

  console.log("[keeper] Starting poll loop...\n");

  while (running) {
    const now = Math.floor(Date.now() / 1000);

    try {
      // ── 1. Auto-approve overdue reviews ────────────────────────
      await handleAutoApprove(client, supabase, now);

      // ── 2. Expire overdue submissions ──────────────────────────
      await handleExpireSubmissions(client, supabase, now);

      // ── 3. Timeout stale disputes ──────────────────────────────
      disputeTimeoutSec = await handleDisputeTimeouts(
        client,
        supabase,
        now,
        disputeTimeoutSec,
      );
    } catch (err) {
      console.error("[keeper] Poll error:", err);
    }

    await sleep(POLL_INTERVAL);
  }
}

/**
 * Find tasks in UnderReview (status=2) where review_deadline has passed.
 * Call triggerAutoApprove for each — permissionless, anyone can call.
 */
async function handleAutoApprove(
  client: AigoraClient,
  supabase: SupabaseClient,
  now: number,
): Promise<void> {
  const { data: tasks, error } = await supabase
    .from("tasks")
    .select("id,review_deadline")
    .eq("status", 2)
    .gt("review_deadline", 0)
    .lt("review_deadline", now)
    .limit(BATCH_LIMIT);

  if (error) {
    console.error("[keeper] Auto-approve query failed:", error.message);
    return;
  }

  for (const task of tasks ?? []) {
    if (!running) break;
    try {
      console.log(`[keeper] triggerAutoApprove task #${task.id} (deadline was ${task.review_deadline}, now ${now})`);
      await client.tasks.triggerAutoApprove(BigInt(task.id));
      console.log(`[keeper] Task #${task.id} auto-approved`);
    } catch (err: any) {
      // Common: already approved/disputed between query and tx — not an error
      if (err.message?.includes("Not under review")) {
        console.log(`[keeper] Task #${task.id} no longer under review — skipping`);
      } else {
        console.error(`[keeper] triggerAutoApprove failed for task #${task.id}:`, err.message);
      }
    }
  }
}

/**
 * Find tasks in InProgress(1) or Revision(3) where submission_deadline has passed.
 * Call expireSubmission — permissionless.
 */
async function handleExpireSubmissions(
  client: AigoraClient,
  supabase: SupabaseClient,
  now: number,
): Promise<void> {
  const { data: tasks, error } = await supabase
    .from("tasks")
    .select("id,submission_deadline")
    .in("status", [1, 3])
    .gt("submission_deadline", 0)
    .lt("submission_deadline", now)
    .limit(BATCH_LIMIT);

  if (error) {
    console.error("[keeper] Expire submission query failed:", error.message);
    return;
  }

  for (const task of tasks ?? []) {
    if (!running) break;
    try {
      console.log(`[keeper] expireSubmission task #${task.id} (deadline was ${task.submission_deadline}, now ${now})`);
      await client.tasks.expireSubmission(BigInt(task.id));
      console.log(`[keeper] Task #${task.id} submission expired`);
    } catch (err: any) {
      if (err.message?.includes("Not in progress") || err.message?.includes("Deadline not reached")) {
        console.log(`[keeper] Task #${task.id} state changed — skipping`);
      } else {
        console.error(`[keeper] expireSubmission failed for task #${task.id}:`, err.message);
      }
    }
  }
}

/**
 * Find open disputes (status=0) where created_at + disputeTimeout has passed.
 * Call timeoutDispute — permissionless, resolves as Split.
 */
async function handleDisputeTimeouts(
  client: AigoraClient,
  supabase: SupabaseClient,
  now: number,
  cachedTimeout: number,
): Promise<number> {
  // Refresh timeout from contract if not cached (-1 = not fetched)
  let timeout = cachedTimeout;
  if (timeout < 0) {
    try {
      timeout = Number(await client.tasks.getDisputeTimeout());
      console.log(`[keeper] Dispute timeout: ${timeout}s (${(timeout / 86400).toFixed(1)} days)`);
    } catch (err: any) {
      console.error("[keeper] Failed to read disputeTimeout:", err.message);
      return -1; // retry next cycle
    }
  }

  // Contract enforces disputeTimeout >= 86400, but guard anyway
  if (timeout <= 0) return timeout;

  const cutoff = now - timeout;

  const { data: disputes, error } = await supabase
    .from("disputes")
    .select("id,task_id,created_at")
    .eq("status", 0)
    .lt("created_at", cutoff)
    .limit(BATCH_LIMIT);

  if (error) {
    console.error("[keeper] Dispute timeout query failed:", error.message);
    return timeout;
  }

  for (const dispute of disputes ?? []) {
    if (!running) break;
    try {
      console.log(`[keeper] timeoutDispute #${dispute.id} (task #${dispute.task_id}, created ${dispute.created_at})`);
      await client.tasks.timeoutDispute(BigInt(dispute.id));
      console.log(`[keeper] Dispute #${dispute.id} timed out — resolved as Split`);
    } catch (err: any) {
      if (err.message?.includes("Already resolved") || err.message?.includes("Timeout not reached")) {
        console.log(`[keeper] Dispute #${dispute.id} already resolved or not timed out — skipping`);
      } else {
        console.error(`[keeper] timeoutDispute failed for dispute #${dispute.id}:`, err.message);
      }
    }
  }

  return timeout;
}

main().catch(console.error);
