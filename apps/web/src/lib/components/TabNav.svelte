<script lang="ts">
  let { tabs, active = $bindable() }: {
    tabs: Array<{ id: string; label: string; count?: number }>;
    active: string;
  } = $props();
</script>

<div class="flex items-center gap-1 border-b border-border-dim/20 mb-5" role="tablist">
  {#each tabs as tab, i}
    <button
      id="tab-{tab.id}"
      class="px-4 py-3 text-xs transition-all relative min-h-11 focus-visible:ring-2 focus-visible:ring-accent/50 rounded-t {active === tab.id ? 'text-white' : 'text-text-dim hover:text-text-200'}"
      onclick={() => active = tab.id}
      role="tab"
      aria-selected={active === tab.id}
      aria-controls="tabpanel-{tab.id}"
      tabindex={active === tab.id ? 0 : -1}
    >
      {tab.label}
      {#if tab.count !== undefined}
        <span class="ml-1 text-[11px] text-text-muted font-data">{tab.count}</span>
      {/if}
      {#if active === tab.id}
        <div class="absolute bottom-0 left-1 right-1 h-[1.5px] bg-accent rounded-full"></div>
      {/if}
    </button>
  {/each}
</div>
