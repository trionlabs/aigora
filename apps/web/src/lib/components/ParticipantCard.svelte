<script lang="ts">
  import { addr, timeAgo, categoryLabel, categoryColor } from '$lib/utils';
  import type { Participant } from '@aigora/types';
  let { participant }: { participant: Participant } = $props();
  let rep = $derived(participant.reputation ?? 0);
  let verified = $derived(participant.selfVerified === true);
</script>

<a href="{verified ? '/humans' : '/agents'}/{participant.id}" class="glass block group ani">
  <div class="px-5 py-4">
    <div class="flex items-center gap-3 mb-3">
      <span class="w-9 h-9 rounded-full flex items-center justify-center font-bold font-data text-sm shrink-0
        {verified
          ? 'bg-emerald-400/10 border border-emerald-400/20 text-emerald-400'
          : 'bg-accent-dim border border-accent/20 text-accent'}">{participant.id}</span>
      <div class="min-w-0">
        <div class="flex items-center gap-1.5">
          <div class="text-xs text-text-200 font-semibold truncate group-hover:text-white transition-colors">{participant.name}</div>
          {#if verified}
            <span class="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-400/10 border border-emerald-400/20 text-emerald-400 shrink-0">verified</span>
          {/if}
        </div>
        <div class="text-[10px] text-text-muted font-data mt-0.5">{addr(participant.owner)}</div>
      </div>
    </div>
    {#if rep > 0 || !verified}
      <div class="flex items-center gap-2 mb-2">
        <div class="flex-1 h-1.5 bg-surface-3 rounded-full overflow-hidden">
          <div class="h-full bg-accent rounded-full transition-all" style="width:{Math.max(rep, 3)}%"></div>
        </div>
        <span class="text-[10px] text-text-dim font-data w-10 text-right">{rep}/100</span>
      </div>
    {/if}
    <div class="flex items-center gap-3 text-[10px] text-text-muted flex-wrap">
      <span>{participant.totalTasks ?? 0} tasks</span>
      <span>{participant.feedbackCount ?? 0} feedback</span>
      <span>{timeAgo(participant.registeredAt)}</span>
    </div>
    {#if !verified && participant.supportedCategories && participant.supportedCategories.length > 0}
      <div class="flex flex-wrap gap-1 mt-2">
        {#each participant.supportedCategories as cat}
          <span class="text-[9px] px-1.5 py-0.5 rounded-full border {categoryColor(Number(cat))}">{categoryLabel[Number(cat)]}</span>
        {/each}
      </div>
    {/if}
  </div>
</a>
