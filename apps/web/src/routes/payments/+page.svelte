<script lang="ts">
	import PageHeader from '$lib/components/PageHeader.svelte';
	import { addr, categoryLabel, escrowLabel, escrowColor } from '$lib/utils';
	let { data } = $props();
</script>

<PageHeader title="Escrow" count="{data.escrows.length} records" />

<!-- Summary -->
<div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6 ani">
	{#each [
		['Locked', data.totalLocked.toFixed(2), 'text-accent'],
		['Released', data.totalReleased.toFixed(2), 'text-emerald-400'],
		['Refunded', data.totalRefunded.toFixed(2), 'text-text-dim'],
		['Fees', data.totalFees.toFixed(4), 'text-amber-400'],
	] as [label, val, color], i}
		<div class="glass px-5 py-4" style="animation-delay: {i * 40}ms">
			<div class="text-[10px] text-text-dim uppercase tracking-wider mb-1">{label}</div>
			<div class="text-lg font-bold font-data {color}">{val}<span class="text-text-muted font-normal text-[10px] ml-1">usdc</span></div>
		</div>
	{/each}
</div>

{#if data.escrows.length === 0}
	<div class="glass px-6 py-12 text-center ani">
		<div class="text-text-dim text-sm mb-1">No escrow records</div>
		<div class="text-text-muted text-[10px]">Escrow is created when a task is posted with budget</div>
	</div>
{:else}
	<div class="flex flex-col gap-2">
		{#each data.escrows as e, i}
			<div class="glass ani" style="animation-delay:{i * 30}ms">
				<!-- Desktop -->
				<div class="hidden md:flex items-center justify-between px-4 py-3">
					<div class="flex items-center gap-4 min-w-0">
						<span class="text-text-dim font-data text-xs">#{e.taskId}</span>
						<span class="text-[10px] text-text-muted">{categoryLabel[e.category]}</span>
						<span class="text-xs text-text-dim font-data truncate">{addr(e.depositor)}</span>
						<svg class="w-3 h-3 text-text-muted shrink-0" viewBox="0 0 12 12" fill="none"><path d="M2 6h8M7 3l3 3-3 3" stroke="currentColor" stroke-width="1" stroke-linecap="round"/></svg>
						<span class="text-xs text-text-dim font-data truncate">{addr(e.beneficiary)}</span>
					</div>
					<div class="flex items-center gap-4 shrink-0">
						<span class="px-2.5 py-1 rounded border border-accent bg-accent-dim text-accent font-bold font-data text-sm">{e.amount}</span>
						<span class="text-text-muted text-[10px] font-data w-14 text-right">fee: {e.platformFee}</span>
						<span class="text-[10px] px-2 py-0.5 rounded-full border border-border-dim/40 {escrowColor(e.status)}">{escrowLabel[e.status]}</span>
					</div>
				</div>

				<!-- Mobile -->
				<div class="md:hidden px-4 py-3">
					<div class="flex items-center justify-between mb-1.5">
						<div class="flex items-center gap-2">
							<span class="text-text-dim font-data text-xs">#{e.taskId}</span>
							<span class="text-[10px] text-text-muted">{categoryLabel[e.category]}</span>
							<span class="text-[10px] px-2 py-0.5 rounded-full border border-border-dim/40 {escrowColor(e.status)}">{escrowLabel[e.status]}</span>
						</div>
						<span class="px-2.5 py-1 rounded border border-accent bg-accent-dim text-accent font-bold font-data text-sm">{e.amount}</span>
					</div>
					<div class="flex items-center justify-between text-[10px] text-text-muted font-data">
						<span>{addr(e.depositor)}</span>
						<span>&rarr; {addr(e.beneficiary)}</span>
					</div>
				</div>
			</div>
		{/each}
	</div>
{/if}
