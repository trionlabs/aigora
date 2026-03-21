<script lang="ts">
	let { data } = $props();

	const escrowStatusLabels: Record<number, string> = { 0: 'LOCKED', 1: 'RELEASED', 2: 'REFUNDED', 3: 'DISPUTED' };
	const escrowStatusColors: Record<number, string> = {
		0: 'bg-accent/20 text-accent', 1: 'bg-accent/20 text-accent',
		2: 'bg-surface-3 text-text-dim', 3: 'bg-red-900/20 text-red-400'
	};
	const categoryLabels: Record<number, string> = { 0: 'DATA', 1: 'CONTENT', 2: 'CODE', 3: 'DEFI' };

	function shortAddr(addr: string) {
		if (addr === '0x0000000000000000000000000000000000000000') return '—';
		return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
	}
</script>

<div class="space-y-8">
	<div>
		<h1 class="text-3xl font-bold font-mono tracking-tight">
			<span class="text-accent">ESCROW</span>
		</h1>
		<p class="font-mono text-xs text-text-dim mt-1">{data.escrows.length} escrow records</p>
	</div>

	<!-- Summary Cards -->
	<div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
		<div class="bg-surface-1 border border-border rounded-xl p-5 card-glow">
			<div class="font-mono text-xs text-text-dim mb-2">LOCKED</div>
			<div class="text-3xl font-bold font-mono text-accent">{data.totalLocked.toFixed(2)}</div>
			<div class="font-mono text-xs text-text-dim">USDC</div>
		</div>
		<div class="bg-surface-1 border border-border rounded-xl p-5 card-glow">
			<div class="font-mono text-xs text-text-dim mb-2">RELEASED</div>
			<div class="text-3xl font-bold font-mono text-accent">{data.totalReleased.toFixed(2)}</div>
			<div class="font-mono text-xs text-text-dim">USDC</div>
		</div>
		<div class="bg-surface-1 border border-border rounded-xl p-5 card-glow">
			<div class="font-mono text-xs text-text-dim mb-2">REFUNDED</div>
			<div class="text-3xl font-bold font-mono text-text">{data.totalRefunded.toFixed(2)}</div>
			<div class="font-mono text-xs text-text-dim">USDC</div>
		</div>
		<div class="bg-surface-1 border border-border rounded-xl p-5 card-glow">
			<div class="font-mono text-xs text-text-dim mb-2">PLATFORM FEES</div>
			<div class="text-3xl font-bold font-mono text-muted">{data.totalFees.toFixed(2)}</div>
			<div class="font-mono text-xs text-text-dim">USDC</div>
		</div>
	</div>

	<!-- Escrow Table -->
	{#if data.escrows.length === 0}
		<div class="bg-surface-1 border border-border border-dashed rounded-xl p-16 text-center">
			<div class="text-4xl mb-4 text-text-dim">◇</div>
			<p class="font-mono text-sm text-text-dim">No escrow records yet</p>
		</div>
	{:else}
		<div class="bg-surface-1 border border-border rounded-xl overflow-hidden">
			<div class="overflow-x-auto">
				<table class="w-full">
					<thead>
						<tr class="border-b border-border bg-surface-2/50">
							<th class="font-mono text-xs text-text-dim text-left p-4">TASK</th>
							<th class="font-mono text-xs text-text-dim text-left p-4">CATEGORY</th>
							<th class="font-mono text-xs text-text-dim text-left p-4">DEPOSITOR</th>
							<th class="font-mono text-xs text-text-dim text-left p-4">BENEFICIARY</th>
							<th class="font-mono text-xs text-text-dim text-right p-4">AMOUNT</th>
							<th class="font-mono text-xs text-text-dim text-right p-4">FEE</th>
							<th class="font-mono text-xs text-text-dim text-center p-4">STATUS</th>
						</tr>
					</thead>
					<tbody>
						{#each data.escrows as escrow, i}
							<tr class="border-b border-border/50 hover:bg-surface-2/30 transition-colors animate-in" style="animation-delay: {i * 0.03}s">
								<td class="p-4 font-mono text-sm font-bold text-text-dim">#{escrow.taskId}</td>
								<td class="p-4 font-mono text-xs text-muted">{categoryLabels[escrow.category]}</td>
								<td class="p-4 font-mono text-xs text-text">{shortAddr(escrow.depositor)}</td>
								<td class="p-4 font-mono text-xs text-text">{shortAddr(escrow.beneficiary)}</td>
								<td class="p-4 font-mono text-sm text-accent text-right font-bold">{escrow.amount} USDC</td>
								<td class="p-4 font-mono text-xs text-text-dim text-right">{escrow.platformFee} USDC</td>
								<td class="p-4 text-center">
									<span class="font-mono text-xs px-2 py-0.5 rounded {escrowStatusColors[escrow.status]}">
										{escrowStatusLabels[escrow.status]}
									</span>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	{/if}
</div>
