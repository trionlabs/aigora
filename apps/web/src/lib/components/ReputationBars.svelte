<script lang="ts">
  let { quality, timeliness, accuracy }: {
    quality: number; timeliness: number; accuracy: number;
  } = $props();
</script>

<div class="flex flex-col gap-2.5">
  {#each [
    { label: 'quality', value: quality, color: 'bg-accent' },
    { label: 'timeliness', value: timeliness, color: 'bg-sky-400' },
    { label: 'accuracy', value: accuracy, color: 'bg-violet-400' },
  ] as bar}
    <div class="flex items-center gap-3">
      <span class="text-[10px] text-text-muted w-16 text-right">{bar.label}</span>
      <div class="flex-1 h-1.5 bg-surface-3 rounded-full overflow-hidden">
        <div class="h-full {bar.color} rounded-full transition-all" style="width:{Math.max(bar.value, 2)}%"></div>
      </div>
      <span class="text-[10px] text-text-dim font-data w-7 text-right">{bar.value}</span>
    </div>
  {/each}
</div>
