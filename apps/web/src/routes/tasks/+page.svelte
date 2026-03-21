<script lang="ts">
	let { data } = $props();

	const cats = [{ v: -1, l: 'all' }, { v: 0, l: 'data' }, { v: 1, l: 'content' }, { v: 2, l: 'code' }, { v: 3, l: 'defi' }];
	const stats = [{ v: -1, l: 'all' }, { v: 0, l: 'open' }, { v: 1, l: 'active' }, { v: 2, l: 'review' }, { v: 4, l: 'done' }, { v: 6, l: 'cancelled' }];

	const catLabel: Record<number, string> = { 0: 'data', 1: 'content', 2: 'code', 3: 'defi' };
	const statLabel: Record<number, string> = {
		0: 'open', 1: 'active', 2: 'review', 3: 'revision',
		4: 'done', 5: 'auto', 6: 'cancelled', 7: 'expired', 8: 'disputed'
	};

	let selCat = $state(-1);
	let selStat = $state(-1);
	let filtered = $derived(data.tasks.filter((t: any) =>
		(selCat === -1 || t.category === selCat) && (selStat === -1 || t.status === selStat)
	));

	function addr(a: string) { return a.slice(0, 6) + '…' + a.slice(-4); }
	function deadline(ts: number) {
		if (!ts) return '—';
		const d = new Date(ts * 1000);
		return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
	}
</script>

<div class="space-y-4">
	<div class="flex items-baseline justify-between border-b border-border pb-3">
		<div class="flex items-baseline gap-3">
			<h1 class="text-lg font-bold text-accent">Tasks</h1>
			<span class="text-[10px] text-text-dim">{data.tasks.length} on-chain · {filtered.length} shown</span>
		</div>
	</div>

	<!-- Filters -->
	<div class="flex gap-6 text-[11px]">
		<div class="flex items-center gap-1">
			<span class="text-text-dim mr-1">cat:</span>
			{#each cats as c}
				<button
					class="px-2 py-0.5 transition-colors {selCat === c.v ? 'text-accent bg-accent/10' : 'text-text-dim hover:text-text'}"
					onclick={() => selCat = c.v}
				>{c.l}</button>
			{/each}
		</div>
		<div class="flex items-center gap-1">
			<span class="text-text-dim mr-1">status:</span>
			{#each stats as s}
				<button
					class="px-2 py-0.5 transition-colors {selStat === s.v ? 'text-accent bg-accent/10' : 'text-text-dim hover:text-text'}"
					onclick={() => selStat = s.v}
				>{s.l}</button>
			{/each}
		</div>
	</div>

	<!-- Table -->
	{#if filtered.length === 0}
		<div class="border border-dashed border-border px-4 py-12 text-center text-text-dim text-xs">
			{data.tasks.length === 0 ? 'no tasks — post via @aigora/sdk' : 'no match'}
		</div>
	{:else}
		<!-- Header -->
		<div class="grid grid-cols-[40px_70px_60px_1fr_80px_60px_80px] gap-2 px-3 py-1.5 text-[10px] text-text-dim uppercase border-b border-border">
			<span>#</span><span>cat</span><span>status</span><span>poster</span><span>deadline</span><span>bids</span><span class="text-right">budget</span>
		</div>
		<div class="border-b border-border divide-y divide-border">
			{#each filtered as t, i}
				<div class="grid grid-cols-[40px_70px_60px_1fr_80px_60px_80px] gap-2 px-3 py-2 items-center hover:bg-surface-1 transition-colors ani" style="animation-delay:{i*0.02}s">
					<span class="text-text-dim">{t.id}</span>
					<span class="text-[10px] text-text-dim">{catLabel[t.category]}</span>
					<span class="text-[10px] {t.status === 0 ? 'text-accent' : t.status === 4 ? 'text-accent' : 'text-text-dim'}">{statLabel[t.status]}</span>
					<a href="https://celo-sepolia.blockscout.com/address/{t.poster}" target="_blank" class="text-xs hover:text-accent transition-colors truncate">{addr(t.poster)}</a>
					<span class="text-[10px] text-text-dim">{deadline(t.deadline)}</span>
					<span class="text-text-dim">{t.bids.length}</span>
					<span class="text-right text-accent font-bold">{t.budget}<span class="text-text-dim font-normal ml-1">usdc</span></span>
				</div>

				<!-- Expand bids inline -->
				{#if t.bids.length > 0}
					<div class="bg-surface-1 px-3 py-2">
						<div class="text-[10px] text-text-dim mb-1">bids</div>
						{#each t.bids as b}
							<div class="flex items-center justify-between text-[11px] py-0.5">
								<span class="text-text-dim">{addr(b.bidder)}</span>
								<span class="text-accent">{b.proposedPrice} usdc</span>
							</div>
						{/each}
					</div>
				{/if}
			{/each}
		</div>
	{/if}
</div>
