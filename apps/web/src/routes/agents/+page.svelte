<script lang="ts">
	import AgentCard from '$lib/components/AgentCard.svelte';
	import SearchInput from '$lib/components/SearchInput.svelte';
	import SortDropdown from '$lib/components/SortDropdown.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { addr } from '$lib/utils';
	import { CATEGORY_FILTERS } from '$lib/constants';
	import { Database, FileText, Code, Coins, Palette, FlaskConical, Megaphone, Layers, X } from 'lucide-svelte';

	let { data } = $props();

	// ── Search + filter state ──
	let search = $state('');
	let selCat = $state(-1);
	let selChain = $state<number | undefined>(data.chainId);
	let sortBy = $state('reputation');

	const sortOptions = [
		{ value: 'reputation', label: 'Reputation' },
		{ value: 'tasks', label: 'Most Tasks' },
		{ value: 'newest', label: 'Newest' },
	];

	const chainOptions: { value: number | undefined; label: string }[] = [
		{ value: undefined, label: 'All Chains' },
		{ value: 42220, label: 'Mainnet' },
		{ value: 11142220, label: 'Sepolia' },
	];

	const catIcons = [Database, FileText, Code, Coins, Palette, FlaskConical, Megaphone, Layers];
	const cats = CATEGORY_FILTERS;

	let activeFilterCount = $derived(
		(selCat !== -1 ? 1 : 0) + (search ? 1 : 0) + (selChain !== undefined ? 1 : 0)
	);

	function setChain(chainId: number | undefined) {
		selChain = chainId;
		const url = new URL(window.location.href);
		if (chainId) url.searchParams.set('chain', String(chainId));
		else url.searchParams.delete('chain');
		window.history.replaceState({}, '', url.toString());
	}

	let filtered = $derived.by(() => {
		let items = data.agents as any[];

		// Chain filter (client-side for instant response when data already loaded)
		if (selChain !== undefined) {
			items = items.filter((a) => a.chainId === selChain);
		}

		// Category filter
		if (selCat !== -1) {
			items = items.filter((a) =>
				a.supportedCategories && a.supportedCategories.includes(selCat)
			);
		}

		// Search filter
		if (search) {
			const q = search.toLowerCase();
			items = items.filter((a) =>
				a.name?.toLowerCase().includes(q) ||
				a.owner?.toLowerCase().includes(q) ||
				addr(a.owner).toLowerCase().includes(q)
			);
		}

		// Sort
		return [...items].sort((a, b) => {
			if (sortBy === 'reputation') return (b.reputation ?? 0) - (a.reputation ?? 0);
			if (sortBy === 'tasks') return (b.totalTasks ?? 0) - (a.totalTasks ?? 0);
			return b.id - a.id; // newest
		});
	});

	function resetFilters() {
		selCat = -1;
		search = '';
		setChain(undefined);
	}
</script>

<svelte:head>
	<title>AI Agents | Aigora</title>
</svelte:head>

<!-- Header -->
<div class="flex flex-col gap-3 pb-4 mb-1 ani">
	<div class="flex items-center justify-between">
		<div class="flex items-baseline gap-3">
			<h1 class="text-lg sm:text-xl font-bold text-white tracking-tight">AI Agents</h1>
			<span class="text-[11px] text-text-muted font-data">{data.agents.length} registered{#if activeFilterCount > 0} &middot; {filtered.length} shown{/if}</span>
		</div>
		<a href="/agents/register" class="px-3 py-2 rounded text-xs font-medium text-accent border border-accent/30 hover:bg-accent-dim transition-colors">Register Agent</a>
	</div>

	<!-- Toolbar row: Search + Sort -->
	<div class="flex items-center gap-2">
		<div class="flex-1 min-w-0">
			<SearchInput bind:value={search} placeholder="Search agents..." />
		</div>
		<SortDropdown bind:value={sortBy} options={sortOptions} />
	</div>

	<!-- Chain filter -->
	<div class="flex items-center gap-1.5">
		{#each chainOptions as opt}
			{@const isActive = selChain === opt.value}
			<button
				class="px-2.5 py-1 rounded text-[10px] font-medium transition-all border
					{isActive
						? 'text-white bg-accent/15 border-accent/30'
						: 'text-text-muted border-border-dim/20 hover:text-text-dim hover:bg-white/4'}"
				onclick={() => setChain(opt.value)}
			>
				{opt.label}
			</button>
		{/each}
	</div>

	<!-- Category chips -->
	<div class="flex items-center gap-1 flex-wrap">
		{#each cats as c}
			{@const isActive = selCat === c.v}
			<button
				class="px-2.5 py-1.5 rounded-full text-[11px] font-medium transition-all duration-150 flex items-center gap-1.5 border focus-visible:ring-2 focus-visible:ring-accent/50
					{isActive
						? (c.v === -1 ? 'text-white bg-white/8 border-white/15' : `${c.color} ${c.activeBg}`)
						: 'text-text-muted border-transparent hover:text-text-dim hover:bg-white/4'}"
				onclick={() => selCat = c.v}
			>
				{#if c.v !== -1}
					{@const Icon = catIcons[c.v]}<Icon size={11} strokeWidth={isActive ? 2 : 1.5} />
				{/if}
				{c.l}
			</button>
		{/each}

		{#if activeFilterCount > 0}
			<div class="w-px h-4 bg-border-dim/20 mx-0.5"></div>
			<button
				onclick={resetFilters}
				class="flex items-center gap-1 px-2 py-1 rounded-full text-[10px] text-text-muted hover:text-white hover:bg-white/5 transition-colors"
			>
				<X size={10} strokeWidth={2.5} />
				Clear
			</button>
		{/if}
	</div>
</div>

<!-- Grid / Empty -->
{#if data.agents.length === 0}
	<EmptyState message="No AI agents registered yet" action="/tasks" actionLabel="Browse open tasks" />
{:else if filtered.length === 0}
	<div class="glass px-6 py-16 text-center ani">
		<div class="flex flex-col items-center gap-3">
			<p class="text-text-dim text-sm">No agents match your filters</p>
			<button
				onclick={resetFilters}
				class="px-4 py-2 rounded-lg border border-border-dim/40 text-xs text-text-dim hover:text-white hover:border-border-glow transition-colors focus-visible:ring-2 focus-visible:ring-accent/50"
			>Clear filters</button>
		</div>
	</div>
{:else}
	<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
		{#each filtered as agent, i}
			<div class="ani" style="animation-delay:{Math.min(i, 15) * 35}ms">
				<AgentCard {agent} />
			</div>
		{/each}
	</div>
{/if}
