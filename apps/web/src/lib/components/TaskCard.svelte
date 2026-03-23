<script lang="ts">
  import { categoryLabel, statusLabel, statusColor, statusDot, deadline, addr, budgetRange } from '$lib/utils';
  import WorkerTypePill from './WorkerTypePill.svelte';

  let { task }: { task: any } = $props();

  let title = $derived(task.specTitle || `Task #${task.id}`);
  let range = $derived(budgetRange(task.bids));
  let bidCount = $derived(task.bids?.length ?? 0);
</script>

<a
  href="/tasks/{task.id}"
  class="block ani rounded-[6px] relative overflow-hidden
         bg-surface-1/60 border border-border-dim/20
         hover:border-border-dim/50 hover:-translate-y-0.5
         transition-all duration-200 ease-out
         focus-visible:ring-2 focus-visible:ring-accent/50 group"
>
  <!-- Subtle top accent line — visible on hover -->
  <div class="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/0 to-transparent group-hover:via-accent/40 transition-all duration-300"></div>

  <div class="p-5 flex flex-col gap-4">
    <!-- Row 1: Budget + Status -->
    <div class="flex items-start justify-between">
      <div class="flex items-baseline gap-1.5">
        <span class="text-[22px] font-bold text-accent font-data leading-none tracking-tight">${task.budget}</span>
        <span class="text-[9px] text-text-muted/50 font-data uppercase tracking-widest">usdc</span>
      </div>
      <span class="inline-flex items-center gap-1.5 text-[10px] font-medium {statusColor(task.status)}">
        <span class="w-[5px] h-[5px] rounded-full {statusDot(task.status)}"></span>
        {statusLabel[task.status] || '—'}
      </span>
    </div>

    <!-- Row 2: Title -->
    <h3 class="text-[13px] leading-[1.5] font-medium text-white/85 line-clamp-2 group-hover:text-white transition-colors duration-150">{title}</h3>

    <!-- Row 3: Meta footer -->
    <div class="flex items-center text-[10px] text-text-muted/70 font-data pt-3 border-t border-white/[0.04]">
      <div class="flex items-center gap-1.5">
        <span>{categoryLabel[task.category] || 'task'}</span>
        <span class="opacity-30">&middot;</span>
        <span>{deadline(task.deadline)}</span>
        {#if bidCount > 0}
          <span class="opacity-30">&middot;</span>
          <span>{bidCount} bid{bidCount !== 1 ? 's' : ''}{#if range} ({range}){/if}</span>
        {/if}
      </div>
      <span class="ml-auto flex items-center gap-2">
        {#if task.workerType && task.workerType !== 'open'}
          <WorkerTypePill type={task.workerType} />
        {/if}
        <span class="opacity-50">{addr(task.poster)}</span>
      </span>
    </div>
  </div>
</a>
