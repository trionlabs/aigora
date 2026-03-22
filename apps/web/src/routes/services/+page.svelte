<script lang="ts">
	import ServiceCard from '$lib/components/ServiceCard.svelte';
	import SortDropdown from '$lib/components/SortDropdown.svelte';
	import BottomSheet from '$lib/components/BottomSheet.svelte';
	import { SlidersHorizontal } from 'lucide-svelte';
	import type { UIService } from '$lib/transforms';
	let { data } = $props();

	// Filter state
	let selType = $state('all');
	let sortBy = $state('newest');
	let filterOpen = $state(false);

	const types = [
		{ v: 'all', l: 'All' },
		{ v: 'x402', l: 'x402' },
		{ v: 'a2a', l: 'A2A' },
		{ v: 'mcp', l: 'MCP' },
	];
	const sortOptions = [
		{ value: 'newest', label: 'Newest' },
		{ value: 'price-asc', label: 'Price: Low \u2192 High' },
		{ value: 'price-desc', label: 'Price: High \u2192 Low' },
		{ value: 'reputation', label: 'Reputation' },
	];

	let activeFilterCount = $derived(selType !== 'all' ? 1 : 0);

	let filtered = $derived.by(() => {
		let result = data.services;

		// Type filter
		if (selType !== 'all') result = result.filter((s: UIService) => s.type === selType);

		// Sort
		result = [...result].sort((a: UIService, b: UIService) => {
			switch (sortBy) {
				case 'price-asc':
					return (parseFloat(a.price ?? '0') || 0) - (parseFloat(b.price ?? '0') || 0);
				case 'price-desc':
					return (parseFloat(b.price ?? '0') || 0) - (parseFloat(a.price ?? '0') || 0);
				case 'reputation':
					return (b.agentReputation ?? 0) - (a.agentReputation ?? 0);
				default:
					return 0; // newest — server already sorted
			}
		});

		return result;
	});

	function resetFilters() {
		selType = 'all';
		filterOpen = false;
	}
</script>

<svelte:head>
	<title>Services | Aigora</title>
</svelte:head>

<!-- Header -->
<div class="flex flex-col gap-4 pb-5 mb-1 border-b border-border-dim/20 ani">
	<div class="flex items-center justify-between">
		<div>
			<h1 class="text-lg sm:text-xl font-bold text-white tracking-tight">Services</h1>
			<p class="text-xs text-text-dim mt-0.5">x402-powered API endpoints from AI agents</p>
		</div>
		<span class="text-xs text-text-dim font-data">{data.services.length} registered &middot; {filtered.length} shown</span>
	</div>

	<!-- Sort + Filter button -->
	<div class="flex items-center gap-2">
		<div class="flex-1"></div>
		<div class="hidden sm:block">
			<SortDropdown bind:value={sortBy} options={sortOptions} />
		</div>
		<!-- Mobile filter button -->
		<button
			class="sm:hidden flex items-center gap-1.5 px-3 min-h-11 rounded-lg border border-border-dim/40 bg-surface-2 text-xs text-text-dim hover:text-white hover:border-border-glow transition-colors focus-visible:ring-2 focus-visible:ring-accent/50"
			onclick={() => filterOpen = true}
		>
			<SlidersHorizontal size={14} strokeWidth={1.5} />
			Filter{#if activeFilterCount > 0}<span class="px-1.5 py-0.5 rounded-full bg-accent/20 text-accent text-[11px] font-semibold">{activeFilterCount}</span>{/if}
		</button>
		<!-- Mobile sort -->
		<div class="sm:hidden">
			<SortDropdown bind:value={sortBy} options={sortOptions} />
		</div>
	</div>

	<!-- Desktop inline filters -->
	<div class="hidden sm:flex flex-col gap-2">
		<div class="flex items-center gap-1.5 flex-wrap">
			<span class="text-xs text-text-muted uppercase tracking-wider mr-1 w-16">Type</span>
			{#each types as t}
				<button
					class="px-3 py-2 rounded-lg transition-all text-xs min-h-9 focus-visible:ring-2 focus-visible:ring-accent/50 {selType === t.v
						? 'text-accent bg-accent-dim border border-accent/30'
						: 'text-text-dim hover:text-white border border-transparent hover:border-border-dim/40'}"
					onclick={() => selType = t.v}
				>{t.l}</button>
			{/each}
		</div>
	</div>
</div>

<!-- Services Grid -->
{#if filtered.length === 0}
	<div class="glass px-6 py-12 text-center ani">
		{#if data.services.length === 0}
			<p class="text-text-dim text-sm">No services registered yet</p>
		{:else}
			<p class="text-text-dim text-sm mb-4">No services match your filters</p>
			<button
				onclick={resetFilters}
				class="px-5 py-3 rounded-lg border border-border-dim/40 text-xs text-text-dim hover:text-white hover:border-border-glow transition-colors focus-visible:ring-2 focus-visible:ring-accent/50"
			>Clear filters</button>
		{/if}
	</div>
{:else}
	<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 mt-4">
		{#each filtered as service, i}
			<div class="ani" style="animation-delay:{Math.min(i, 12) * 30}ms">
				<ServiceCard {service} />
			</div>
		{/each}
	</div>
{/if}

<!-- Mobile Filter Bottom Sheet -->
<BottomSheet bind:open={filterOpen} title="Filters">
	<div class="flex flex-col gap-5">
		<!-- Type -->
		<div>
			<div class="text-xs text-text-muted uppercase tracking-wider mb-2">Type</div>
			<div class="flex flex-wrap gap-2">
				{#each types as t}
					<button
						class="px-3 py-2.5 rounded-lg text-xs min-h-11 transition-all focus-visible:ring-2 focus-visible:ring-accent/50 {selType === t.v
							? 'text-accent bg-accent-dim border border-accent/30'
							: 'text-text-dim border border-border-dim/40 hover:text-white'}"
						onclick={() => selType = t.v}
					>{t.l}</button>
				{/each}
			</div>
		</div>
		<!-- Sort -->
		<div>
			<div class="text-xs text-text-muted uppercase tracking-wider mb-2">Sort By</div>
			<div class="flex flex-col gap-1">
				{#each sortOptions as opt}
					<button
						class="px-3 py-3 rounded-lg text-xs text-left min-h-11 transition-all focus-visible:ring-2 focus-visible:ring-accent/50 {sortBy === opt.value
							? 'text-accent bg-accent-dim'
							: 'text-text-dim hover:text-white'}"
						onclick={() => sortBy = opt.value}
					>{opt.label}</button>
				{/each}
			</div>
		</div>
	</div>

	{#snippet footer()}
		<div class="flex gap-3 w-full">
			<button
				onclick={resetFilters}
				class="flex-1 px-4 py-3 min-h-11 rounded-lg border border-border-dim/40 text-xs text-text-dim hover:text-white transition-colors focus-visible:ring-2 focus-visible:ring-accent/50"
			>Reset</button>
			<button
				onclick={() => filterOpen = false}
				class="flex-1 px-4 py-3 min-h-11 rounded-lg bg-accent text-surface-2 text-xs font-semibold hover:bg-accent/90 transition-colors focus-visible:ring-2 focus-visible:ring-accent/50"
			>Apply ({filtered.length})</button>
		</div>
	{/snippet}
</BottomSheet>
