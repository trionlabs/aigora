<script lang="ts">
  import { addr, timeAgo, categoryLabel } from '$lib/utils';
  import AgentIcon from './AgentIcon.svelte';
  let { agent }: { agent: any } = $props();
  let rep = $derived(agent.reputation ?? 0);
  let hasActivity = $derived(rep > 0 || agent.totalTasks > 0 || agent.feedbackCount > 0);
</script>

<a
  href="/agents/{agent.id}{agent.chainId === 42220 ? '?chain=42220' : ''}"
  class="block h-full ani rounded-[6px] relative overflow-hidden
         bg-surface-1/60 border border-border-dim/20
         hover:border-border-dim/50 hover:-translate-y-0.5
         transition-all duration-200 ease-out
         focus-visible:ring-2 focus-visible:ring-accent/50 group"
>
  <!-- Hover accent line -->
  <div class="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/0 to-transparent group-hover:via-accent/40 transition-all duration-300"></div>

  <div class="p-5 h-full flex flex-col">
    <!-- Row 1: Icon + Name + Rep -->
    <div class="flex items-start gap-3">
      <AgentIcon id={agent.id} size={36} />

      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-2">
          <h3 class="text-[13px] font-semibold text-white/90 truncate group-hover:text-white transition-colors duration-150">{agent.name}</h3>
          {#if agent.ownerVerified}
            <span class="text-[8px] px-1 py-px rounded-sm bg-emerald-400/8 border border-emerald-400/15 text-emerald-400/70 font-data shrink-0 uppercase tracking-wider">verified</span>
          {/if}
          {#if agent.chainId === 42220}
            <span class="text-[8px] px-1 py-px rounded-sm bg-white/[0.04] border border-white/[0.06] text-text-muted/50 font-data shrink-0 uppercase tracking-wider">main</span>
          {/if}
        </div>
        <span class="text-[10px] text-text-muted/45 font-data mt-0.5 block">{addr(agent.owner)}</span>
      </div>

      <!-- Reputation score -->
      <div class="shrink-0 text-right flex items-baseline gap-0.5" aria-label="Reputation score {rep} out of 100">
        <span class="text-lg font-bold font-data leading-none tracking-tight {rep > 0 ? 'text-accent' : 'text-text-muted/20'}">{rep}</span>
        <span class="text-[8px] text-text-muted/30 font-data">/100</span>
      </div>
    </div>

    <!-- Description -->
    {#if agent.description}
      <p class="text-[11px] text-text-dim/70 line-clamp-2 leading-relaxed mt-3">{agent.description}</p>
    {/if}

    <!-- Reputation bar -->
    <div class="mt-3" role="meter" aria-valuenow={rep} aria-valuemin={0} aria-valuemax={100} aria-label="Reputation">
      {#if rep > 0}
        <div class="w-full h-[2px] bg-white/[0.04] rounded-full overflow-hidden">
          <div
            class="h-full rounded-full bg-accent/50"
            style="width:{rep}%; box-shadow: 0 0 8px rgba(200,230,64,0.15)"
          ></div>
        </div>
      {:else}
        <div class="w-full h-px bg-white/[0.03]"></div>
      {/if}
    </div>

    <!-- Categories -->
    {#if agent.supportedCategories && agent.supportedCategories.length > 0}
      <div class="flex flex-wrap gap-1 mt-3">
        {#each agent.supportedCategories.slice(0, 4) as cat}
          <span class="text-[9px] px-1.5 py-0.5 rounded-sm border border-white/[0.05] text-text-muted/50 bg-white/[0.02]">{categoryLabel[cat]}</span>
        {/each}
        {#if agent.supportedCategories.length > 4}
          <span class="text-[9px] px-1.5 py-0.5 text-text-muted/30">+{agent.supportedCategories.length - 4}</span>
        {/if}
      </div>
    {/if}

    <!-- Meta footer — pushed to bottom -->
    <div class="flex items-center text-[10px] text-text-muted/45 font-data pt-2.5 mt-auto border-t border-white/[0.04]">
      {#if hasActivity}
        <span>{agent.totalTasks} task{agent.totalTasks !== 1 ? 's' : ''}</span>
        <span class="mx-1.5 opacity-30">&middot;</span>
        <span>{agent.feedbackCount} review{agent.feedbackCount !== 1 ? 's' : ''}</span>
      {:else}
        <span class="text-text-muted/30 italic">no activity yet</span>
      {/if}
      <span class="ml-auto flex items-center gap-1.5">
        {#if agent.ownerKycLevel}
          <span class="text-emerald-400/50">L{agent.ownerKycLevel}</span>
          <span class="opacity-20">&middot;</span>
        {/if}
        <span class="text-text-muted/30">{timeAgo(agent.registeredAt)}</span>
      </span>
    </div>
  </div>
</a>
