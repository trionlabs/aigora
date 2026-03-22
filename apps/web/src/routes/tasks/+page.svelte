<script lang="ts">
	import TaskCard from '$lib/components/TaskCard.svelte';
	import SearchInput from '$lib/components/SearchInput.svelte';
	import SortDropdown from '$lib/components/SortDropdown.svelte';
	import BottomSheet from '$lib/components/BottomSheet.svelte';
	import { SlidersHorizontal } from 'lucide-svelte';
	import { categoryLabel } from '$lib/utils';
	let { data } = $props();

	// Filter state
	let search = $state('');
	let selCat = $state(-1);
	let selStat = $state(-1);
	let selWorker = $state('all');
	let sortBy = $state('newest');
	let filterOpen = $state(false);

	const cats = [{ v: -1, l: 'All' }, { v: 0, l: 'Data' }, { v: 1, l: 'Content' }, { v: 2, l: 'Code' }, { v: 3, l: 'DeFi' }, { v: 4, l: 'Design' }, { v: 5, l: 'Research' }, { v: 6, l: 'Marketing' }, { v: 7, l: 'Other' }];
	const stats = [{ v: -1, l: 'All' }, { v: 0, l: 'Open' }, { v: 1, l: 'Active' }, { v: 2, l: 'Review' }, { v: 4, l: 'Done' }, { v: 6, l: 'Cancelled' }];
	const workerTypes = [{ v: 'all', l: 'All' }, { v: 'human', l: 'Human Only' }, { v: 'bot', l: 'Agent Only' }, { v: 'any', l: 'Open' }];
	const sortOptions = [
		{ value: 'newest', label: 'Newest' },
		{ value: 'budget-desc', label: 'Budget: High → Low' },
		{ value: 'budget-asc', label: 'Budget: Low → High' },
		{ value: 'deadline', label: 'Deadline: Urgent' },
		{ value: 'bids', label: 'Most Bids' },
	];

	let activeFilterCount = $derived(
		(selCat !== -1 ? 1 : 0) + (selStat !== -1 ? 1 : 0) + (selWorker !== 'all' ? 1 : 0) + (search ? 1 : 0)
	);

	let filtered = $derived.by(() => {
		let result = data.tasks;

		// Category filter
		if (selCat !== -1) result = result.filter((t: any) => t.category === selCat);

		// Status filter
		if (selStat !== -1) result = result.filter((t: any) => t.status === selStat);

		// Worker type filter (from resolved spec workerType or solverType)
		if (selWorker !== 'all') {
			result = result.filter((t: any) => {
				const wt = t.workerType || t.solverType || 'any';
				if (selWorker === 'human') return wt === 'human' || wt === 'human_only';
				if (selWorker === 'bot') return wt === 'bot' || wt === 'agent_only';
				if (selWorker === 'any') return wt === 'any' || wt === 'human+bot' || wt === 'open';
				return true;
			});
		}

		// Text search
		if (search) {
			const q = search.toLowerCase();
			result = result.filter((t: any) =>
				(t.specTitle?.toLowerCase().includes(q)) ||
				(t.specDescription?.toLowerCase().includes(q)) ||
				String(t.id).includes(q) ||
				(categoryLabel[t.category]?.includes(q))
			);
		}

		// Sort
		result = [...result].sort((a: any, b: any) => {
			switch (sortBy) {
				case 'budget-desc': return parseFloat(b.budget) - parseFloat(a.budget);
				case 'budget-asc': return parseFloat(a.budget) - parseFloat(b.budget);
				case 'deadline': return a.deadline - b.deadline;
				case 'bids': return (b.bids?.length || 0) - (a.bids?.length || 0);
				default: return b.id - a.id; // newest
			}
		});

		return result;
	});

	function resetFilters() {
		selCat = -1;
		selStat = -1;
		selWorker = 'all';
		search = '';
		filterOpen = false;
	}
</script>

<!-- Header -->
<div class="flex flex-col gap-4 pb-5 mb-1 border-b border-border-dim/20 ani">
	<div class="flex items-center justify-between">
		<div class="flex items-baseline gap-3">
			<h1 class="text-lg sm:text-xl font-bold text-white tracking-tight">Tasks</h1>
			<span class="text-xs text-text-dim font-data">{data.tasks.length} on-chain · {filtered.length} shown</span>
		</div>
		<a href="/tasks/create" class="px-4 py-2.5 rounded-lg text-xs font-semibold bg-accent text-surface-2 hover:bg-accent/90 transition-colors focus-visible:ring-2 focus-visible:ring-accent/50">+ New Task</a>
	</div>

	<!-- Search + Sort + Filter button -->
	<div class="flex items-center gap-2">
		<div class="flex-1">
			<SearchInput bind:value={search} placeholder="Search tasks..." />
		</div>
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
			<span class="text-xs text-text-muted uppercase tracking-wider mr-1 w-16">Category</span>
			{#each cats as c}
				<button
					class="px-3 py-2 rounded-lg transition-all text-xs min-h-9 focus-visible:ring-2 focus-visible:ring-accent/50 {selCat === c.v
						? 'text-accent bg-accent-dim border border-accent/30'
						: 'text-text-dim hover:text-white border border-transparent hover:border-border-dim/40'}"
					onclick={() => selCat = c.v}
				>{c.l}</button>
			{/each}
		</div>
		<div class="flex items-center gap-1.5 flex-wrap">
			<span class="text-xs text-text-muted uppercase tracking-wider mr-1 w-16">Status</span>
			{#each stats as s}
				<button
					class="px-3 py-2 rounded-lg transition-all text-xs min-h-9 focus-visible:ring-2 focus-visible:ring-accent/50 {selStat === s.v
						? 'text-accent bg-accent-dim border border-accent/30'
						: 'text-text-dim hover:text-white border border-transparent hover:border-border-dim/40'}"
					onclick={() => selStat = s.v}
				>{s.l}</button>
			{/each}
		</div>
		<div class="flex items-center gap-1.5 flex-wrap">
			<span class="text-xs text-text-muted uppercase tracking-wider mr-1 w-16">Worker</span>
			{#each workerTypes as w}
				<button
					class="px-3 py-2 rounded-lg transition-all text-xs min-h-9 focus-visible:ring-2 focus-visible:ring-accent/50 {selWorker === w.v
						? 'text-accent bg-accent-dim border border-accent/30'
						: 'text-text-dim hover:text-white border border-transparent hover:border-border-dim/40'}"
					onclick={() => selWorker = w.v}
				>{w.l}</button>
			{/each}
		</div>
	</div>
</div>

<!-- Tasks Grid -->
{#if filtered.length === 0}
	<div class="glass px-6 py-12 text-center ani">
		{#if data.tasks.length === 0}
			<p class="text-text-dim text-sm mb-4">No tasks on-chain yet</p>
			<a href="/tasks/create" class="inline-block px-5 py-3 rounded-lg bg-accent text-surface-2 font-semibold text-xs hover:bg-accent/90 transition-colors focus-visible:ring-2 focus-visible:ring-accent/50">Create the first task &rarr;</a>
		{:else}
			<p class="text-text-dim text-sm mb-4">No tasks match your filters</p>
			<button
				onclick={resetFilters}
				class="px-5 py-3 rounded-lg border border-border-dim/40 text-xs text-text-dim hover:text-white hover:border-border-glow transition-colors focus-visible:ring-2 focus-visible:ring-accent/50"
			>Clear filters</button>
		{/if}
	</div>
{:else}
	<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 mt-4">
		{#each filtered as task, i}
			<div class="ani" style="animation-delay:{Math.min(i, 12) * 30}ms">
				<TaskCard {task} />
			</div>
		{/each}
	</div>
{/if}

<!-- Mobile Filter Bottom Sheet -->
<BottomSheet bind:open={filterOpen} title="Filters">
	<div class="flex flex-col gap-5">
		<!-- Category -->
		<div>
			<div class="text-xs text-text-muted uppercase tracking-wider mb-2">Category</div>
			<div class="flex flex-wrap gap-2">
				{#each cats as c}
					<button
						class="px-3 py-2.5 rounded-lg text-xs min-h-11 transition-all focus-visible:ring-2 focus-visible:ring-accent/50 {selCat === c.v
							? 'text-accent bg-accent-dim border border-accent/30'
							: 'text-text-dim border border-border-dim/40 hover:text-white'}"
						onclick={() => selCat = c.v}
					>{c.l}</button>
				{/each}
			</div>
		</div>
		<!-- Status -->
		<div>
			<div class="text-xs text-text-muted uppercase tracking-wider mb-2">Status</div>
			<div class="flex flex-wrap gap-2">
				{#each stats as s}
					<button
						class="px-3 py-2.5 rounded-lg text-xs min-h-11 transition-all focus-visible:ring-2 focus-visible:ring-accent/50 {selStat === s.v
							? 'text-accent bg-accent-dim border border-accent/30'
							: 'text-text-dim border border-border-dim/40 hover:text-white'}"
						onclick={() => selStat = s.v}
					>{s.l}</button>
				{/each}
			</div>
		</div>
		<!-- Worker Type -->
		<div>
			<div class="text-xs text-text-muted uppercase tracking-wider mb-2">Worker Type</div>
			<div class="flex flex-wrap gap-2">
				{#each workerTypes as w}
					<button
						class="px-3 py-2.5 rounded-lg text-xs min-h-11 transition-all focus-visible:ring-2 focus-visible:ring-accent/50 {selWorker === w.v
							? 'text-accent bg-accent-dim border border-accent/30'
							: 'text-text-dim border border-border-dim/40 hover:text-white'}"
						onclick={() => selWorker = w.v}
					>{w.l}</button>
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
