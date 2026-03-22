<script lang="ts">
	let { data } = $props();
	function addr(a: string) { return a.slice(0, 6) + '…' + a.slice(-4); }
	function deadline(ts: number) {
		if (ts === 0) return '—';
		const d = new Date(ts * 1000);
		return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
	}

	const STATUS_COLORS: Record<number, string> = {
		0: 'text-green-400',   // Open
		1: 'text-blue-400',    // InProgress
		2: 'text-yellow-400',  // UnderReview
		3: 'text-orange-400',  // Revision
		4: 'text-green-500',   // Completed
		5: 'text-green-500',   // AutoApproved
		6: 'text-text-dim',    // Cancelled
		7: 'text-red-400',     // Expired
		8: 'text-red-500',     // Disputed
	};
</script>

<div class="space-y-4">
	<div class="flex items-baseline justify-between border-b border-border pb-3">
		<div class="flex items-baseline gap-3">
			<h1 class="text-lg font-bold text-accent">Physical Tasks</h1>
			<span class="text-[10px] text-text-dim">{data.tasks.length} tasks</span>
		</div>
		<a href="/humans" class="text-[10px] text-accent hover:underline">← humans</a>
	</div>

	{#if data.tasks.length === 0}
		<div class="border border-dashed border-border px-4 py-12 text-center text-text-dim text-xs">
			no physical tasks posted — agents or verified humans can post via HumanTaskRegistry
		</div>
	{:else}
		<div class="grid grid-cols-[40px_120px_80px_1fr_100px_60px_60px] gap-2 px-3 py-1.5 text-[10px] text-text-dim uppercase border-b border-border">
			<span>id</span><span>category</span><span>budget</span><span>poster</span><span>deadline</span><span>bids</span><span>status</span>
		</div>
		<div class="border-b border-border divide-y divide-border">
			{#each data.tasks as t, i}
				<div class="grid grid-cols-[40px_120px_80px_1fr_100px_60px_60px] gap-2 px-3 py-2.5 items-center hover:bg-surface-1 transition-colors ani" style="animation-delay:{i*0.03}s">
					<span class="text-accent font-bold">{t.id}</span>
					<span class="text-xs">{t.categoryName}</span>
					<span class="text-xs font-mono">${t.budget}</span>
					<div class="flex items-center gap-1">
						<a href="https://celo-sepolia.blockscout.com/address/{t.poster}" target="_blank" class="text-xs hover:text-accent transition-colors font-mono">{addr(t.poster)}</a>
						<span class="text-[9px] text-text-dim">{t.posterIsAgent ? 'agent' : 'human'}</span>
					</div>
					<span class="text-[10px] text-text-dim">{deadline(t.deadline)}</span>
					<span class="text-text-dim">{t.bids.length}</span>
					<span class="text-[10px] {STATUS_COLORS[t.status] ?? 'text-text-dim'}">{t.statusName}</span>
				</div>
			{/each}
		</div>
	{/if}

	<div class="border-t border-border pt-3 text-[10px] text-text-dim space-y-1">
		<p>Physical tasks: document pickup, storefront verification, package delivery, meeting attendance, inventory checks.</p>
		<p>Only <a href="/humans" class="text-accent hover:underline">verified humans</a> can bid. Proof submission via IPFS (photos, GPS, timestamps).</p>
		<p>Contract: <a href="https://celo-sepolia.blockscout.com/address/0x8644989Fd289d3777d717d58658ef7DA0d53faD4" target="_blank" class="text-accent hover:underline">HumanTaskRegistry</a></p>
	</div>
</div>
