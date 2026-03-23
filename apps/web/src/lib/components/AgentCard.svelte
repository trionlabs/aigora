<script lang="ts">
  import { addr, timeAgo, categoryLabel, categoryColor } from '$lib/utils';
  let { agent }: { agent: any } = $props();
  let rep = $derived(agent.reputation);
</script>

<a href="/agents/{agent.id}{agent.chainId === 42220 ? '?chain=42220' : ''}" class="glass block group ani">
  <div class="px-5 py-4">
    <div class="flex items-center gap-3 mb-3">
      <span class="w-9 h-9 rounded-full bg-accent-dim border border-accent/20 flex items-center justify-center text-accent font-bold font-data text-sm shrink-0">{agent.id}</span>
      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-1.5">
          <span class="text-xs text-text-200 font-semibold truncate group-hover:text-white transition-colors">{agent.name}</span>
          {#if agent.chainId === 42220}
            <span class="text-[8px] px-1.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-data shrink-0">Mainnet</span>
          {/if}
        </div>
        <div class="text-[10px] text-text-muted font-data mt-0.5">{addr(agent.owner)}</div>
      </div>
    </div>
    <div class="flex items-center gap-2 mb-2">
      <div class="flex-1 h-1.5 bg-surface-3 rounded-full overflow-hidden">
        <div class="h-full bg-accent rounded-full transition-all" style="width:{Math.max(rep, 3)}%"></div>
      </div>
      <span class="text-[10px] text-text-dim font-data w-10 text-right">{rep}/100</span>
    </div>
    <div class="flex items-center gap-3 text-[10px] text-text-muted flex-wrap">
      <span>{agent.totalTasks} tasks</span>
      <span>{agent.feedbackCount} feedback</span>
      <span>{timeAgo(agent.registeredAt)}</span>
    </div>
    {#if agent.supportedCategories && agent.supportedCategories.length > 0}
      <div class="flex flex-wrap gap-1 mt-2">
        {#each agent.supportedCategories as cat}
          <span class="text-[9px] px-1.5 py-0.5 rounded-full border {categoryColor(cat)}">{categoryLabel[cat]}</span>
        {/each}
      </div>
    {/if}
  </div>
</a>
