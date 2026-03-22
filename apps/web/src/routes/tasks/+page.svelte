<script lang="ts">
	import PageHeader from '$lib/components/PageHeader.svelte';
	import { addr, deadline, categoryLabel, statusLabel, statusColor, statusDot, categoryColor } from '$lib/utils';
	let { data } = $props();

	const cats = [{ v: -1, l: 'all' }, { v: 0, l: 'data' }, { v: 1, l: 'content' }, { v: 2, l: 'code' }, { v: 3, l: 'defi' }];
	const stats = [{ v: -1, l: 'all' }, { v: 0, l: 'open' }, { v: 1, l: 'active' }, { v: 2, l: 'review' }, { v: 4, l: 'done' }, { v: 6, l: 'cancelled' }];

	let selCat = $state(-1);
	let selStat = $state(-1);
	let selWorker = $state(-1);
	let expandedTask = $state<number | null>(null);

	let filtered = $derived(data.tasks.filter((t: any) =>
		(selCat === -1 || t.category === selCat) && (selStat === -1 || t.status === selStat)
	));

	function toggleBids(taskId: number) {
		expandedTask = expandedTask === taskId ? null : taskId;
	}
</script>

<PageHeader title="Tasks" count="{data.tasks.length} on-chain · {filtered.length} shown">
	<a href="/tasks/create" class="text-xs text-surface font-semibold bg-accent hover:bg-accent/90 px-4 py-1.5 rounded transition-colors">+ New Task</a>
</PageHeader>

<!-- Filters -->
<div class="flex flex-col sm:flex-row gap-3 sm:gap-6 text-xs mb-5">
	<div class="flex items-center gap-1 flex-wrap">
		<span class="text-text-muted mr-1 text-[10px] uppercase tracking-wider">category</span>
		{#each cats as c}
			<button
				class="px-2.5 py-1 rounded-full transition-all text-[11px] {selCat === c.v
					? 'text-accent bg-accent-dim border border-accent/30'
					: 'text-text-dim hover:text-white border border-transparent hover:border-border-dim/40'}"
				onclick={() => selCat = c.v}
			>{c.l}</button>
		{/each}
	</div>
	<div class="flex items-center gap-1 flex-wrap">
		<span class="text-text-muted mr-1 text-[10px] uppercase tracking-wider">status</span>
		{#each stats as s}
			<button
				class="px-2.5 py-1 rounded-full transition-all text-[11px] {selStat === s.v
					? 'text-accent bg-accent-dim border border-accent/30'
					: 'text-text-dim hover:text-white border border-transparent hover:border-border-dim/40'}"
				onclick={() => selStat = s.v}
			>{s.l}</button>
		{/each}
	</div>
	<div class="flex items-center gap-1 flex-wrap">
		<span class="text-text-muted mr-1 text-[10px] uppercase tracking-wider">workers</span>
		{#each [{ v: -1, l: 'all' }, { v: 0, l: 'agents' }, { v: 1, l: 'humans' }] as w}
			<button
				class="px-2.5 py-1 rounded-full transition-all text-[11px] {selWorker === w.v
					? 'text-accent bg-accent-dim border border-accent/30'
					: 'text-text-dim hover:text-white border border-transparent hover:border-border-dim/40'}"
				onclick={() => selWorker = w.v}
			>{w.l}</button>
		{/each}
	</div>
</div>

<!-- Tasks list -->
{#if filtered.length === 0}
	<div class="glass px-6 py-12 text-center ani">
		{#if data.tasks.length === 0}
			<div class="text-text-dim text-sm mb-3">No tasks on-chain yet</div>
			<a href="/tasks/create" class="inline-block px-4 py-2 rounded bg-accent text-surface font-semibold text-xs hover:bg-accent/90 transition-colors">Create the first task &rarr;</a>
		{:else}
			<div class="text-text-dim text-sm">No tasks match current filters</div>
		{/if}
	</div>
{:else}
	<div class="flex flex-col gap-2">
		{#each filtered as t, i}
			<button
				type="button"
				class="glass w-full text-left ani"
				style="animation-delay:{i * 30}ms"
				onclick={() => toggleBids(t.id)}
			>
				<!-- Main row -->
				<div class="flex items-center justify-between px-4 py-3 gap-3">
					<div class="flex items-center gap-3 min-w-0 flex-wrap">
						<div class="w-1.5 h-1.5 rounded-full shrink-0 {statusDot(t.status)}"></div>
						<span class="text-text-dim font-data text-xs">#{t.id}</span>
						<span class="text-[10px] px-2 py-0.5 rounded-full border {categoryColor(t.category)}">{categoryLabel[t.category]}</span>
						<span class="text-[10px] {statusColor(t.status)}">{statusLabel[t.status]}</span>
						<span class="text-text-muted text-[10px] hidden sm:inline font-data">{addr(t.poster)}</span>
						<span class="text-text-muted text-[10px] hidden sm:inline">
							<svg class="inline w-3 h-3 mr-0.5 -mt-px" viewBox="0 0 10 10" fill="none"><circle cx="5" cy="5" r="4" stroke="#656d88" stroke-width="0.8"/><path d="M5 3v2.5l1.5 1" stroke="#656d88" stroke-width="0.7" stroke-linecap="round"/></svg>
							{deadline(t.deadline)}
						</span>
					</div>
					<div class="flex items-center gap-3 shrink-0">
						<span class="text-text-dim text-[10px]">{t.bids.length} bids</span>
						<span class="px-2.5 py-1 rounded border border-accent bg-accent-dim text-accent font-semibold font-data text-sm whitespace-nowrap">$ {t.budget}</span>
					</div>
				</div>
			</button>

			<!-- Expandable bids -->
			{#if expandedTask === t.id && t.bids.length > 0}
				<div class="glass px-5 py-3 ani -mt-1">
					<div class="text-[10px] text-text-muted uppercase tracking-wider mb-2">Bids ({t.bids.length})</div>
					{#each t.bids as b}
						<div class="flex items-center justify-between text-xs py-2 border-b border-border-dim/20 last:border-0">
							<div class="flex items-center gap-2">
								<span class="font-data text-text-dim">{addr(b.bidder)}</span>
								{#if b.proposalIPFS}
									<span class="text-[9px] text-accent/70 border border-accent/20 px-1.5 py-0.5 rounded-full">proposal</span>
								{/if}
							</div>
							<span class="px-2 py-0.5 rounded border border-accent bg-accent-dim text-accent font-data font-semibold text-xs">{b.proposedPrice} usdc</span>
						</div>
					{/each}
				</div>
			{/if}
		{/each}
	</div>
{/if}
