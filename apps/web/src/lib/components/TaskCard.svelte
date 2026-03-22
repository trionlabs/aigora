<script lang="ts">
  import { categoryLabel, statusLabel, statusColor, statusDot, categoryBorderColor, deadline, addr, budgetRange } from '$lib/utils';
  import { categoryColor } from '$lib/utils';
  import WorkerTypePill from './WorkerTypePill.svelte';

  let { task }: { task: any } = $props();

  let title = $derived(task.specTitle || `Task #${task.id} \u00b7 ${categoryLabel[task.category] || 'task'}`);
  let range = $derived(budgetRange(task.bids));
  let bidCount = $derived(task.bids?.length ?? 0);
</script>

<a
  href="/tasks/{task.id}"
  class="glass block ani border-l-[3px] {categoryBorderColor(task.category)} focus-visible:ring-2 focus-visible:ring-accent/50 rounded"
>
  <div class="p-4 sm:p-5 flex flex-col gap-3">
    <!-- Title -->
    <h3 class="text-sm font-medium text-white line-clamp-2">{title}</h3>

    <!-- Status / Category / Worker type pills -->
    <div class="flex flex-wrap items-center gap-2">
      <!-- Status -->
      <span class="inline-flex items-center gap-1.5 text-xs {statusColor(task.status)}">
        <span class="w-1.5 h-1.5 rounded-full {statusDot(task.status)}"></span>
        {statusLabel[task.status] || 'unknown'}
      </span>

      <!-- Category pill -->
      <span class="text-xs px-1.5 py-0.5 rounded-full border {categoryColor(task.category)}">
        {categoryLabel[task.category] || 'task'}
      </span>

      <!-- Worker type -->
      {#if task.workerType}
        <WorkerTypePill type={task.workerType} />
      {/if}
    </div>

    <!-- Budget + details row -->
    <div class="flex items-start gap-3">
      <!-- Budget block -->
      <div class="shrink-0">
        <div class="text-lg font-bold text-accent font-data">${task.budget}</div>
        <div class="text-xs text-text-dim">USDC</div>
      </div>

      <!-- Deadline, bids, poster -->
      <div class="flex flex-col gap-1 min-w-0 text-xs text-text-dim">
        <span>
          <span class="font-data">{deadline(task.deadline)}</span>
          {#if bidCount > 0 && range}
            <span class="mx-1">&middot;</span>
            <span class="font-data">{bidCount} bid{bidCount !== 1 ? 's' : ''} ({range})</span>
          {/if}
        </span>
        <span class="font-data">posted by {addr(task.poster)}</span>
      </div>
    </div>
  </div>
</a>
