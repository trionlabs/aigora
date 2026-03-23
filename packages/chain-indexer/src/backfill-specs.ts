/**
 * Backfill script: populate spec_title, spec_description, solver_type
 * for existing tasks that have spec_ipfs but NULL spec_title.
 *
 * Usage: npx tsx src/backfill-specs.ts
 *
 * Safe to re-run — only processes tasks with NULL spec_title.
 * Processes in batches of 20, 5 concurrent IPFS fetches per batch.
 */
import 'dotenv/config';
import { getSupabase } from './supabase.js';
import { fetchMetadata } from './handlers/agent-registry.js';

const BATCH_SIZE = 20;
const IPFS_CONCURRENCY = 5;
const FETCH_TIMEOUT = 5_000;

function mapSolverType(specSolverType: string | undefined): string {
  if (specSolverType === 'bot') return 'agent';
  if (specSolverType === 'human') return 'human';
  return 'any';
}

async function fetchWithTimeout(uri: string): Promise<any | null> {
  return Promise.race([
    fetchMetadata(uri, { skipAllowlist: true }),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), FETCH_TIMEOUT)),
  ]);
}

async function main() {
  const sb = getSupabase();

  // Count total tasks needing backfill
  const { count } = await sb
    .from('tasks')
    .select('id', { count: 'exact', head: true })
    .not('spec_ipfs', 'eq', '')
    .is('spec_title', null);

  console.log(`[backfill-specs] ${count ?? 0} tasks need spec backfill`);
  if (!count) return;

  let processed = 0;
  let updated = 0;
  let failed = 0;

  while (true) {
    // Fetch batch of tasks missing spec_title
    const { data: tasks, error } = await sb
      .from('tasks')
      .select('id, spec_ipfs')
      .not('spec_ipfs', 'eq', '')
      .is('spec_title', null)
      .order('id', { ascending: true })
      .limit(BATCH_SIZE);

    if (error) {
      console.error('[backfill-specs] Query error:', error.message);
      break;
    }
    if (!tasks || tasks.length === 0) break;

    // Process in concurrent batches
    for (let i = 0; i < tasks.length; i += IPFS_CONCURRENCY) {
      const batch = tasks.slice(i, i + IPFS_CONCURRENCY);
      const results = await Promise.allSettled(
        batch.map(async (task) => {
          const spec = await fetchWithTimeout(task.spec_ipfs);
          if (!spec) {
            // Mark with fallback title so it's not re-queried in next loop
            await sb.from('tasks').update({ spec_title: `Task #${task.id}` }).eq('id', task.id);
            failed++;
            return;
          }

          const updates: Record<string, unknown> = {
            spec_title: spec.title || `Task #${task.id}`,
          };
          if (spec.description) {
            updates.spec_description = spec.description.slice(0, 1000);
          }
          const solverType = mapSolverType(spec.solverType);
          if (solverType !== 'any') {
            updates.solver_type = solverType;
          }

          const { error: updateErr } = await sb
            .from('tasks')
            .update(updates)
            .eq('id', task.id);

          if (updateErr) {
            console.error(`[backfill-specs] Update failed for task ${task.id}:`, updateErr.message);
            failed++;
          } else {
            updated++;
          }
        })
      );

      processed += batch.length;
    }

    console.log(`[backfill-specs] Progress: ${processed}/${count} processed, ${updated} updated, ${failed} failed`);
  }

  console.log(`[backfill-specs] Done. ${updated} updated, ${failed} failed out of ${processed} processed.`);
}

main().catch((e) => {
  console.error('[backfill-specs] Fatal:', e);
  process.exit(1);
});
