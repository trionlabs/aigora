<script lang="ts">
  import { addr, timeAgo } from '$lib/utils';
  let { feedbacks }: { feedbacks: Array<{ from: string; quality: number; timeliness: number; accuracy: number; timestamp: number }> } = $props();
</script>

{#if feedbacks.length === 0}
  <div class="glass px-6 py-8 text-center">
    <div class="text-text-dim text-sm">No feedback received yet</div>
  </div>
{:else}
  <div class="flex flex-col gap-2">
    {#each feedbacks as fb, i}
      <div class="glass px-4 py-3 ani" style="animation-delay:{i * 30}ms">
        <div class="flex items-center justify-between mb-2">
          <span class="text-xs text-text-dim font-data">{addr(fb.from)}</span>
          <span class="text-[10px] text-text-muted">{timeAgo(fb.timestamp)}</span>
        </div>
        <div class="grid grid-cols-3 gap-3">
          {#each [
            { l: 'quality', v: fb.quality, c: 'bg-accent' },
            { l: 'timeliness', v: fb.timeliness, c: 'bg-sky-400' },
            { l: 'accuracy', v: fb.accuracy, c: 'bg-violet-400' },
          ] as bar}
            <div>
              <div class="text-[9px] text-text-muted mb-0.5">{bar.l}</div>
              <div class="flex items-center gap-1.5">
                <div class="flex-1 h-1 bg-surface-3 rounded-full overflow-hidden">
                  <div class="h-full {bar.c} rounded-full" style="width:{bar.v}%"></div>
                </div>
                <span class="text-[9px] text-text-dim font-data">{bar.v}</span>
              </div>
            </div>
          {/each}
        </div>
      </div>
    {/each}
  </div>
{/if}
