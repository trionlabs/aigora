<script lang="ts">
	import { statusDot, statusLabel, statusColor, categoryLabel, categoryColor } from '$lib/utils';
	import WorkerTypePill from './WorkerTypePill.svelte';

	let { task, ctaLabel = '', ctaHref = '' } = $props<{
		task: any;
		ctaLabel?: string;
		ctaHref?: string;
	}>();
</script>

<div class="glass flex items-center justify-between px-4 py-3 gap-3 ani">
	<div class="flex items-center gap-3 min-w-0 flex-wrap">
		<div class="w-1.5 h-1.5 rounded-full shrink-0 {statusDot(task.status)}"></div>
		<span class="text-text-dim font-data text-xs">#{task.id}</span>
		<span class="text-[10px] px-2 py-0.5 rounded-full border {categoryColor(task.category)}">{categoryLabel[task.category]}</span>
		<span class="text-[10px] {statusColor(task.status)}">{statusLabel[task.status]}</span>
		{#if task.workerType}
			<WorkerTypePill type={task.workerType} />
		{/if}
		<span class="text-text-muted text-[10px] hidden sm:inline">{task.bids?.length ?? 0} bids</span>
	</div>
	<div class="flex items-center gap-3 shrink-0">
		<span class="px-2.5 py-1 rounded border border-accent bg-accent-dim text-accent font-semibold font-data text-sm whitespace-nowrap">$ {task.budget}</span>
		{#if ctaLabel}
			<a href={ctaHref} class="px-3 py-1.5 rounded text-xs font-semibold bg-cta-bg text-cta-text hover:opacity-90 transition-opacity">{ctaLabel}</a>
		{/if}
	</div>
</div>
