<script lang="ts">
	let { data } = $props();

	const esLabel: Record<number, string> = { 0: 'locked', 1: 'released', 2: 'refunded', 3: 'disputed' };
	const catLabel: Record<number, string> = { 0: 'data', 1: 'content', 2: 'code', 3: 'defi' };

	function addr(a: string) {
		if (a === '0x0000000000000000000000000000000000000000') return '—';
		return a.slice(0, 6) + '…' + a.slice(-4);
	}
</script>

<div class="space-y-4">
	<div class="flex items-baseline justify-between border-b border-border pb-3">
		<div class="flex items-baseline gap-3">
			<h1 class="text-lg font-bold text-accent">Escrow</h1>
			<span class="text-[10px] text-text-dim">{data.escrows.length} records</span>
		</div>
	</div>

	<!-- Summary row -->
	<div class="grid grid-cols-4 border border-border divide-x divide-border">
		{#each [
			['locked', data.totalLocked.toFixed(2)],
			['released', data.totalReleased.toFixed(2)],
			['refunded', data.totalRefunded.toFixed(2)],
			['fees', data.totalFees.toFixed(4)],
		] as [label, val]}
			<div class="px-4 py-3">
				<div class="text-[10px] text-text-dim uppercase">{label}</div>
				<div class="text-lg font-bold text-accent">{val}<span class="text-text-dim font-normal text-[10px] ml-1">usdc</span></div>
			</div>
		{/each}
	</div>

	{#if data.escrows.length === 0}
		<div class="border border-dashed border-border px-4 py-12 text-center text-text-dim text-xs">
			no escrow records
		</div>
	{:else}
		<div class="grid grid-cols-[40px_60px_1fr_1fr_80px_80px_70px] gap-2 px-3 py-1.5 text-[10px] text-text-dim uppercase border-b border-border">
			<span>task</span><span>cat</span><span>depositor</span><span>beneficiary</span><span class="text-right">amount</span><span class="text-right">fee</span><span>status</span>
		</div>
		<div class="border-b border-border divide-y divide-border">
			{#each data.escrows as e, i}
				<div class="grid grid-cols-[40px_60px_1fr_1fr_80px_80px_70px] gap-2 px-3 py-2 items-center hover:bg-surface-1 transition-colors ani" style="animation-delay:{i*0.03}s">
					<span class="text-text-dim">#{e.taskId}</span>
					<span class="text-[10px] text-text-dim">{catLabel[e.category]}</span>
					<span class="text-xs text-text-dim">{addr(e.depositor)}</span>
					<span class="text-xs text-text-dim">{addr(e.beneficiary)}</span>
					<span class="text-right text-accent font-bold">{e.amount}</span>
					<span class="text-right text-text-dim text-[11px]">{e.platformFee}</span>
					<span class="text-[10px] {e.status === 0 ? 'text-accent' : e.status === 1 ? 'text-accent' : 'text-text-dim'}">{esLabel[e.status]}</span>
				</div>
			{/each}
		</div>
	{/if}
</div>
