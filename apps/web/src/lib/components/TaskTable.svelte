<script lang="ts">
  import { categoryLabel, statusLabel, statusColor, statusDot, categoryColor } from '$lib/utils';
  let { tasks, emptyMessage = 'No tasks' }: { tasks: any[]; emptyMessage?: string } = $props();
</script>

{#if tasks.length === 0}
  <div class="rounded-[6px] bg-surface-1/60 border border-border-dim/20 px-6 py-8 text-center">
    <div class="text-text-muted/50 text-sm">{emptyMessage}</div>
  </div>
{:else}
  <div class="flex flex-col gap-2">
    {#each tasks as t, i}
      <div class="rounded-[6px] bg-surface-1/60 border border-border-dim/20 flex items-center justify-between px-4 py-3 ani" style="animation-delay:{i * 30}ms">
        <div class="flex items-center gap-2.5 min-w-0 flex-wrap">
          <div class="w-1.5 h-1.5 rounded-full shrink-0 {statusDot(t.status)}"></div>
          <span class="text-text-muted/50 font-data text-[10px]">#{t.id}</span>
          <span class="text-[9px] px-1.5 py-0.5 rounded-sm border border-white/[0.05] text-text-muted/50 bg-white/[0.02]">{categoryLabel[t.category]}</span>
          <span class="text-[10px] {statusColor(t.status)}">{statusLabel[t.status]}</span>
        </div>
        <span class="px-2.5 py-1 rounded-[4px] border border-accent/20 bg-accent/8 text-accent font-bold font-data text-sm">${t.budget}</span>
      </div>
    {/each}
  </div>
{/if}
