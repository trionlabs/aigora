<script lang="ts">
  import { addr, timeAgo, categoryLabel } from '$lib/utils';
  import type { Participant } from '@aigora/types';
  let { participant }: { participant: Participant } = $props();
  let rep = $derived(participant.reputation ?? 0);
  let verified = $derived(participant.selfVerified === true);
  let initial = $derived((participant.name?.[0] ?? '#').toUpperCase());
</script>

<a
  href="{verified ? '/humans' : '/agents'}/{participant.id}"
  class="block ani rounded-[6px] relative overflow-hidden
         bg-surface-1/60 border border-border-dim/20
         hover:border-border-dim/50 hover:-translate-y-0.5
         transition-all duration-200 ease-out group"
>
  <div class="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/0 to-transparent group-hover:via-accent/40 transition-all duration-300"></div>

  <div class="p-5 flex flex-col gap-3">
    <!-- Identity row -->
    <div class="flex items-start gap-3">
      <div class="w-8 h-8 rounded-md shrink-0 flex items-center justify-center text-[11px] font-bold
                  {rep > 0 ? 'bg-accent/10 text-accent/80 border border-accent/15' : 'bg-white/[0.03] text-text-muted/30 border border-white/[0.05]'}">
        {initial}
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-2">
          <span class="text-sm font-semibold text-white/90 truncate group-hover:text-white transition-colors duration-150">{participant.name}</span>
          {#if verified}
            <span class="text-[7px] px-1 py-px rounded-sm bg-white/[0.04] border border-white/[0.06] text-text-muted/40 font-data shrink-0 uppercase tracking-[0.12em]">kyc</span>
          {/if}
        </div>
        <span class="text-[10px] text-text-muted/35 font-data mt-0.5 block">{addr(participant.owner)}</span>
      </div>
      <div class="shrink-0 text-right flex items-baseline gap-0.5">
        <span class="text-xl font-bold font-data leading-none tracking-tight {rep > 0 ? 'text-accent' : 'text-text-muted/15'}">{rep}</span>
        <span class="text-[7px] text-text-muted/25 font-data">/100</span>
      </div>
    </div>

    <!-- Reputation bar -->
    {#if rep > 0}
      <div class="w-full h-[2px] bg-white/[0.04] rounded-full overflow-hidden">
        <div class="h-full rounded-full bg-accent/50" style="width:{rep}%; box-shadow: 0 0 8px rgba(200,230,64,0.15)"></div>
      </div>
    {:else}
      <div class="w-full h-px bg-white/[0.03]"></div>
    {/if}

    <!-- Categories -->
    {#if !verified && participant.supportedCategories && participant.supportedCategories.length > 0}
      <div class="flex flex-wrap gap-1">
        {#each participant.supportedCategories.slice(0, 4) as cat}
          <span class="text-[9px] px-1.5 py-0.5 rounded-sm border border-white/[0.05] text-text-muted/45 bg-white/[0.02]">{categoryLabel[Number(cat)]}</span>
        {/each}
        {#if participant.supportedCategories.length > 4}
          <span class="text-[9px] px-1.5 py-0.5 text-text-muted/25">+{participant.supportedCategories.length - 4}</span>
        {/if}
      </div>
    {/if}

    <!-- Meta footer -->
    <div class="flex items-center text-[10px] text-text-muted/45 font-data pt-2.5 border-t border-white/[0.04]">
      <span>{participant.totalTasks ?? 0} task{(participant.totalTasks ?? 0) !== 1 ? 's' : ''}</span>
      <span class="mx-1.5 opacity-30">&middot;</span>
      <span>{participant.feedbackCount ?? 0} review{(participant.feedbackCount ?? 0) !== 1 ? 's' : ''}</span>
      <span class="ml-auto text-text-muted/25">{timeAgo(participant.registeredAt)}</span>
    </div>
  </div>
</a>
