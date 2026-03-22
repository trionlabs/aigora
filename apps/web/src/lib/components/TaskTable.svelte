<script lang="ts">
  import { addr, categoryLabel, statusLabel, statusColor, statusDot, categoryColor } from '$lib/utils';
  let { tasks, emptyMessage = 'No tasks' }: { tasks: any[]; emptyMessage?: string } = $props();
</script>

{#if tasks.length === 0}
  <div class="glass px-6 py-8 text-center">
    <div class="text-text-dim text-sm">{emptyMessage}</div>
  </div>
{:else}
  <div class="flex flex-col gap-2">
    {#each tasks as t, i}
      <div class="glass flex items-center justify-between px-4 py-3 ani" style="animation-delay:{i * 30}ms">
        <div class="flex items-center gap-3 min-w-0 flex-wrap">
          <div class="w-1.5 h-1.5 rounded-full shrink-0 {statusDot(t.status)}"></div>
          <span class="text-text-dim font-data text-xs">#{t.id}</span>
          <span class="text-[10px] px-2 py-0.5 rounded-full border {categoryColor(t.category)}">{categoryLabel[t.category]}</span>
          <span class="text-[10px] {statusColor(t.status)}">{statusLabel[t.status]}</span>
        </div>
        <span class="px-2.5 py-1 rounded border border-accent bg-accent-dim text-accent font-semibold font-data text-sm">{t.budget}</span>
      </div>
    {/each}
  </div>
{/if}
