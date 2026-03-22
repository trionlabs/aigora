<script lang="ts">
  let { groups, values = $bindable() }: {
    groups: Array<{ label: string; options: Array<{ v: number | string; l: string }> }>;
    values: Record<string, number | string>;
  } = $props();
</script>

<div class="flex flex-col sm:flex-row gap-3 sm:gap-6 text-xs mb-5">
  {#each groups as group}
    <div class="flex items-center gap-1 flex-wrap">
      <span class="text-text-muted mr-1 text-[10px] uppercase tracking-wider">{group.label}</span>
      {#each group.options as opt}
        <button
          class="px-2.5 py-1 rounded-full transition-all text-[11px] {values[group.label] === opt.v
            ? 'text-accent bg-accent-dim border border-accent/30'
            : 'text-text-dim hover:text-white border border-transparent hover:border-border-dim/40'}"
          onclick={() => values[group.label] = opt.v}
        >{opt.l}</button>
      {/each}
    </div>
  {/each}
</div>
