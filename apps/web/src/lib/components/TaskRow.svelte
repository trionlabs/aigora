<script lang="ts">
	import { statusDot, statusLabel, statusColor, categoryLabel, categoryColor } from '$lib/utils';
	import WorkerTypePill from './WorkerTypePill.svelte';

	let { task, ctaLabel = '', ctaHref = '' } = $props<{
		task: any;
		ctaLabel?: string;
		ctaHref?: string;
	}>();
</script>

<div class="rounded-[6px] bg-surface-1/60 border border-border-dim/20 flex items-center justify-between px-4 py-3 gap-3 ani">
	<div class="flex items-center gap-2.5 min-w-0 flex-wrap">
		<div class="w-1.5 h-1.5 rounded-full shrink-0 {statusDot(task.status)}"></div>
		<span class="text-text-muted/50 font-data text-[10px]">#{task.id}</span>
		<span class="text-[9px] px-1.5 py-0.5 rounded-sm border border-white/[0.05] text-text-muted/50 bg-white/[0.02]">{categoryLabel[task.category]}</span>
		<span class="text-[10px] {statusColor(task.status)}">{statusLabel[task.status]}</span>
		{#if task.workerType && task.workerType !== 'open'}
			<WorkerTypePill type={task.workerType} />
		{/if}
		<span class="text-text-muted/40 text-[10px] font-data hidden sm:inline">{task.bids?.length ?? 0} bids</span>
	</div>
	<div class="flex items-center gap-3 shrink-0">
		<span class="px-2.5 py-1 rounded-[4px] border border-accent/20 bg-accent/8 text-accent font-bold font-data text-sm whitespace-nowrap">${task.budget}</span>
		{#if ctaLabel}
			<a href={ctaHref} class="px-3 py-1.5 rounded-[4px] text-xs font-semibold bg-accent text-surface-2 hover:bg-accent/90 transition-colors">{ctaLabel}</a>
		{/if}
	</div>
</div>
