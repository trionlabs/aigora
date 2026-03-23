import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } from './config.js';

let _client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!_client) {
    _client = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return _client;
}

// ── Advisory lock ────────────────────────────────────────────────────
// Ensures only one indexer instance writes at a time.
// Uses an atomic UPDATE on a special '_lock' row in indexer_state
// as a poor-man's advisory lock (no custom Postgres RPC needed).
export async function acquireAdvisoryLock(): Promise<boolean> {
  const sb = getSupabase();

  // Try to claim the lock — also claim if stale (>5 min old, likely crashed process)
  const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  const { data, error } = await sb
    .from('indexer_state')
    .update({ status: 'running', last_processed_at: new Date().toISOString() })
    .eq('contract_name', '_lock')
    .or(`status.eq.idle,last_processed_at.lt.${fiveMinAgo}`)
    .select();

  if (error) {
    // Lock table not ready — create the _lock row and retry once
    console.warn('[lock] Advisory lock error, attempting to create _lock row:', error.message);
    await sb.from('indexer_state').upsert(
      { contract_name: '_lock', last_processed_block: 0, status: 'idle' },
      { onConflict: 'contract_name' },
    );
    const retry = await sb
      .from('indexer_state')
      .update({ status: 'running', last_processed_at: new Date().toISOString() })
      .eq('contract_name', '_lock')
      .eq('status', 'idle')
      .select();
    if (retry.error || !retry.data?.length) {
      console.error('[lock] Failed to acquire lock after retry');
      return false;
    }
    return true;
  }

  return data && data.length > 0; // true = lock acquired
}

export async function releaseAdvisoryLock(): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb
    .from('indexer_state')
    .update({ status: 'idle', last_processed_at: new Date().toISOString() })
    .eq('contract_name', '_lock');

  if (error) {
    console.warn('[lock] Failed to release lock:', error.message);
  } else {
    console.log('[lock] Released');
  }
}

// ── Batch writer ─────────────────────────────────────────────────────
// Accumulates upsert operations by table and flushes them in bulk.
// This dramatically reduces the number of API calls during backfill
// or high-throughput watcher batches.

interface PendingBatch {
  rows: Record<string, any>[];
  onConflict: string;
}

const pending = new Map<string, PendingBatch>();
let _batchStats = { queued: 0, flushed: 0 };

/**
 * Queue a row for batch upsert.
 * Rows accumulate per table and are flushed together when flushBatch() is called.
 */
export function queueUpsert(
  table: string,
  row: Record<string, any>,
  onConflict: string,
): void {
  const existing = pending.get(table);
  if (existing) {
    // Verify onConflict consistency — all rows in a table batch must share it
    if (existing.onConflict !== onConflict) {
      console.warn(
        `[batch] onConflict mismatch for table "${table}": ` +
        `expected "${existing.onConflict}", got "${onConflict}". Flushing existing batch first.`,
      );
      // Flush the existing batch for this table before starting a new one
      flushTable(table, existing).catch((err) =>
        console.error(`[batch] Emergency flush for "${table}" failed:`, err),
      );
      pending.set(table, { rows: [row], onConflict });
    } else {
      existing.rows.push(row);
    }
  } else {
    pending.set(table, { rows: [row], onConflict });
  }
  _batchStats.queued++;
}

/**
 * Flush all pending upserts for every table.
 * Each table is flushed with a single bulk upsert call.
 */
export async function flushBatch(): Promise<void> {
  if (pending.size === 0) return;

  const tables = [...pending.entries()];
  pending.clear();

  let totalRows = 0;
  for (const [table, batch] of tables) {
    totalRows += batch.rows.length;
    await flushTable(table, batch);
  }

  if (totalRows > 0) {
    _batchStats.flushed += totalRows;
    console.log(
      `[batch] Flushed ${totalRows} rows across ${tables.length} table(s) ` +
      `(lifetime: ${_batchStats.queued} queued, ${_batchStats.flushed} flushed)`,
    );
  }
}

async function flushTable(table: string, batch: PendingBatch): Promise<void> {
  const sb = getSupabase();
  const { rows, onConflict } = batch;

  try {
    const { error } = await sb
      .from(table)
      .upsert(rows, { onConflict });

    if (error) {
      console.error(
        `[batch] Bulk upsert failed for "${table}" (${rows.length} rows, onConflict="${onConflict}"):`,
        error.message,
      );
      console.error(
        `[batch] Failed rows for "${table}":`,
        JSON.stringify(rows.map((r) => r.id ?? r.task_id ?? Object.keys(r).slice(0, 3))),
      );
    }
  } catch (err) {
    console.error(
      `[batch] Exception during flush for "${table}" (${rows.length} rows):`,
      (err as Error).message,
    );
    console.error(
      `[batch] Failed rows for "${table}":`,
      JSON.stringify(rows.map((r) => r.id ?? r.task_id ?? Object.keys(r).slice(0, 3))),
    );
  }
}

/**
 * Returns the number of pending rows across all tables (for diagnostics).
 */
export function getPendingCount(): number {
  let count = 0;
  for (const batch of pending.values()) {
    count += batch.rows.length;
  }
  return count;
}

// ── Notification helpers ─────────────────────────────────────────────

// Notifications are only emitted during live watching, not during backfill.
// This prevents spamming users with historical events on re-index.
let _notificationsEnabled = false;

export function enableNotifications(): void {
  _notificationsEnabled = true;
}

/**
 * Insert a notification directly (not batched) so Supabase Realtime fires
 * immediately. Skipped during backfill to prevent duplicate spam.
 * Failures are logged but never block event processing.
 */
export async function insertNotification(params: {
  wallet: string;
  type: string;
  title: string;
  description?: string;
  data?: Record<string, unknown>;
  relatedTaskId?: number;
}): Promise<void> {
  if (!_notificationsEnabled) return; // skip during backfill
  if (!params.wallet) return; // skip if no recipient
  const sb = getSupabase();
  const { error } = await sb.from('notifications').insert({
    wallet: params.wallet.toLowerCase(),
    type: params.type,
    title: params.title,
    description: params.description ?? null,
    data: params.data ?? null,
    related_task_id: params.relatedTaskId ?? null,
  });
  if (error) {
    console.warn(`[notify] ${params.type} for ${params.wallet}: ${error.message}`);
  }
}

/**
 * Lookup poster + accepted_bidder for a task.
 * Returns empty strings if task not found (e.g. during backfill race).
 */
export async function lookupTaskParties(taskId: string): Promise<{
  poster: string;
  worker: string | null;
}> {
  const sb = getSupabase();
  const { data } = await sb
    .from('tasks')
    .select('poster,accepted_bidder')
    .eq('id', taskId)
    .maybeSingle();
  return {
    poster: data?.poster ?? '',
    worker: data?.accepted_bidder ?? null,
  };
}

// ── Indexer state helpers ────────────────────────────────────────────

export async function getLastProcessedBlock(
  contractName: string,
): Promise<bigint> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('indexer_state')
    .select('last_processed_block')
    .eq('contract_name', contractName)
    .maybeSingle();
  if (error) {
    console.warn(`[state] Error reading indexer_state for ${contractName}:`, error.message);
    return 0n;
  }
  return data ? BigInt(data.last_processed_block) : 0n;
}

export async function setLastProcessedBlock(
  contractName: string,
  blockNumber: bigint,
): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb.from('indexer_state').upsert(
    {
      contract_name: contractName,
      last_processed_block: blockNumber.toString(),
      last_processed_at: new Date().toISOString(),
    },
    { onConflict: 'contract_name' },
  );
  if (error) {
    console.error(`[state] Failed to update indexer_state for ${contractName}:`, error.message);
  }
}
