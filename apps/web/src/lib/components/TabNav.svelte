<script lang="ts">
  let { tabs, active = $bindable() }: {
    tabs: Array<{ id: string; label: string; count?: number }>;
    active: string;
  } = $props();
</script>

<div class="flex items-center gap-1 border-b border-border-dim/20 mb-5">
  {#each tabs as tab}
    <button
      class="px-3 py-2 text-xs transition-all relative {active === tab.id ? 'text-white' : 'text-text-dim hover:text-text-200'}"
      onclick={() => active = tab.id}
    >
      {tab.label}
      {#if tab.count !== undefined}
        <span class="ml-1 text-[10px] text-text-muted font-data">{tab.count}</span>
      {/if}
      {#if active === tab.id}
        <div class="absolute bottom-0 left-1 right-1 h-[1.5px] bg-accent rounded-full"></div>
      {/if}
    </button>
  {/each}
</div>
