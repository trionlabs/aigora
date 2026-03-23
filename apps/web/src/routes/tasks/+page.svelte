<script lang="ts">
	import TaskCard from '$lib/components/TaskCard.svelte';
	import SearchInput from '$lib/components/SearchInput.svelte';
	import SortDropdown from '$lib/components/SortDropdown.svelte';
	import BottomSheet from '$lib/components/BottomSheet.svelte';
	import { SlidersHorizontal, X, Users, Bot, Globe, Database, FileText, Code, Coins, Palette, FlaskConical, Megaphone, Layers, CircleDot, Zap, ListFilter } from 'lucide-svelte';
	import Tooltip from '$lib/components/Tooltip.svelte';
	import SkeletonGrid from '$lib/components/SkeletonGrid.svelte';
	import { categoryLabel } from '$lib/utils';
	import { CATEGORY_FILTERS, TASKS_PAGE_SIZE } from '$lib/constants';
	import { bannerStore } from '$lib/banner.svelte';
	import TasksListBanner from '$lib/banner-content/TasksListBanner.svelte';
	let { data } = $props();

	$effect(() => {
		bannerStore.set(TasksListBanner);
		return () => bannerStore.clear();
	});

	// Cursor-based pagination — O(1) vs OFFSET's O(n)
	let extraTasks = $state<typeof data.tasks>([]);
	let enrichedTasks = $state<typeof data.tasks | null>(null);
	let nextCursor = $state<string | null>(null);
	let hasMoreOverride = $state<boolean | null>(null);
	let loadingMore = $state(false);

	// Reset pagination when SSR data changes (navigation)
	$effect.pre(() => {
		void data.tasks;
		extraTasks = [];
		enrichedTasks = null;
		nextCursor = null;
		hasMoreOverride = null;
	});

	// Merge streamed enrichment into base tasks when it resolves
	$effect(() => {
		data.enriched.then((enriched: typeof data.tasks) => {
			enrichedTasks = enriched;
		});
	});

	// Combined views — use enriched data when available, else raw tasks
	let baseTasks = $derived(enrichedTasks ?? data.tasks);
	let allTasks = $derived([...baseTasks, ...extraTasks]);
	let hasMore = $derived(hasMoreOverride ?? data.hasMore);
	let currentCursor = $derived(nextCursor ?? data.nextCursor);

	async function loadMore() {
		if (loadingMore || !hasMore || !currentCursor) return;
		loadingMore = true;
		try {
			const params = new URLSearchParams({ cursor: currentCursor, limit: String(TASKS_PAGE_SIZE) });
			if (selCat !== -1) params.set('category', String(selCat));
			const res = await fetch(`/api/tasks?${params}`);
			const json = await res.json();
			extraTasks = [...extraTasks, ...json.tasks];
			nextCursor = json.nextCursor;
			hasMoreOverride = json.hasMore;
		} catch (e) { console.error('[tasks] loadMore failed:', e); } finally { loadingMore = false; }
	}

	// Filter state
	let search = $state('');
	let selCat = $state(-1);
	let showOpen = $state(true);    // status 0 — default ON
	let showOngoing = $state(false); // status 1,2,3 — default OFF
	let selWorker = $state('all');
	let sortBy = $state('newest');
	let filterOpen = $state(false);

	const hasTasks = $derived(allTasks.length > 0);

	// Category definitions (from shared constants)
	const catIcons = [Database, FileText, Code, Coins, Palette, FlaskConical, Megaphone, Layers];
	const cats = CATEGORY_FILTERS;

	const sortOptions = [
		{ value: 'newest', label: 'Newest' },
		{ value: 'budget-desc', label: 'Budget: High → Low' },
		{ value: 'budget-asc', label: 'Budget: Low → High' },
		{ value: 'deadline', label: 'Deadline: Urgent' },
		{ value: 'bids', label: 'Most Bids' },
	];

	// Default state is Open=on, Ongoing=off — only count as active filter if changed from default
	let activeFilterCount = $derived(
		(selCat !== -1 ? 1 : 0) + ((!showOpen || showOngoing) ? 1 : 0) + (selWorker !== 'all' ? 1 : 0) + (search ? 1 : 0)
	);

	let filtered = $derived.by(() => {
		let result = allTasks;
		if (selCat !== -1) result = result.filter((t: any) => t.category === selCat);
		// Status filter: Open (0) and Ongoing (1,2,3) — exclude Done/Cancelled/etc always
		result = result.filter((t: any) => {
			if (t.status === 0) return showOpen;
			if (t.status >= 1 && t.status <= 3) return showOngoing;
			return false; // hide Done, Cancelled, Expired, Disputed
		});
		if (selWorker !== 'all') {
			result = result.filter((t: any) => {
				const wt = t.solverType || 'any';
				if (selWorker === 'human') return wt === 'human';
				if (selWorker === 'bot') return wt === 'bot';
				if (selWorker === 'any') return wt === 'any' || wt === 'human+bot';
				return true;
			});
		}
		if (search) {
			const q = search.toLowerCase();
			result = result.filter((t: any) =>
				(t.specTitle?.toLowerCase().includes(q)) ||
				(t.specDescription?.toLowerCase().includes(q)) ||
				String(t.id).includes(q) ||
				(categoryLabel[t.category]?.includes(q))
			);
		}
		result = [...result].sort((a: any, b: any) => {
			switch (sortBy) {
				case 'budget-desc': return parseFloat(b.budget) - parseFloat(a.budget);
				case 'budget-asc': return parseFloat(a.budget) - parseFloat(b.budget);
				case 'deadline': return a.deadline - b.deadline;
				case 'bids': return (b.bids?.length || 0) - (a.bids?.length || 0);
				default: return b.id - a.id;
			}
		});
		return result;
	});

	function toggleOpen() {
		if (showOpen && !showOngoing) return; // at least one must stay on
		showOpen = !showOpen;
	}
	function toggleOngoing() {
		if (showOngoing && !showOpen) return; // at least one must stay on
		showOngoing = !showOngoing;
	}

	function resetFilters() {
		selCat = -1;
		showOpen = true;
		showOngoing = false;
		selWorker = 'all';
		search = '';
		filterOpen = false;
	}
</script>

<svelte:head>
	<title>Tasks | Aigora</title>
</svelte:head>

<!-- Header -->
<div class="flex flex-col gap-3 pb-4 mb-1 ani">
	<div class="flex items-center justify-between">
		<div class="flex items-baseline gap-3">
			<h1 class="text-lg sm:text-xl font-bold text-white tracking-tight">Tasks</h1>
			<span class="text-[9px] font-bold tracking-wider px-1.5 py-0.5 rounded bg-accent/10 text-accent border border-accent/20 relative -top-0.5">BETA</span>
			<span class="text-[11px] text-text-muted font-data">{allTasks.length} loaded{#if activeFilterCount > 0} · {filtered.length} shown{/if}</span>
		</div>
		<a href="/tasks/create" class="px-4 py-2 rounded-lg text-xs font-semibold bg-accent text-surface-2 hover:bg-accent/90 transition-colors focus-visible:ring-2 focus-visible:ring-accent/50">+ New Task</a>
	</div>

	<!-- Toolbar row: Search + Status toggle + Worker toggle + Sort -->
	<div class="flex items-center gap-2">
		<div class="flex-1 min-w-0">
			<SearchInput bind:value={search} placeholder="Search tasks..." />
		</div>

		<!-- Desktop controls -->
		<div class="hidden sm:flex items-center gap-2">
			<!-- Status: independent toggles (both on by default) -->
			<div class="flex items-center rounded-lg bg-surface-1 border border-border-dim/20 p-0.5">
				<Tooltip text="Tasks accepting bids — no solver assigned yet">
					<button
						class="px-3 py-1.5 rounded-md text-[11px] font-medium transition-all duration-150 flex items-center gap-1.5
							{showOpen ? 'text-accent bg-accent/10 shadow-sm' : 'text-text-muted/40 hover:text-text-muted'}"
						onclick={toggleOpen}
					>
						<CircleDot size={10} strokeWidth={2} />
						Open
					</button>
				</Tooltip>
				<Tooltip text="Solver assigned — work in progress or under review">
					<button
						class="px-3 py-1.5 rounded-md text-[11px] font-medium transition-all duration-150 flex items-center gap-1.5
							{showOngoing ? 'text-sky-400 bg-sky-400/10 shadow-sm' : 'text-text-muted/40 hover:text-text-muted'}"
						onclick={toggleOngoing}
					>
						<Zap size={10} strokeWidth={2} />
						Ongoing
					</button>
				</Tooltip>
			</div>

			<!-- Worker: icon segmented control -->
			<div class="flex items-center rounded-lg bg-surface-1 border border-border-dim/20 p-0.5">
				<Tooltip text="Show all — humans and AI agents">
					<button
						class="w-8 h-7 rounded-md flex items-center justify-center transition-all duration-150
							{selWorker === 'all' ? 'text-white bg-surface-3 shadow-sm' : 'text-text-muted hover:text-text-dim'}"
						onclick={() => selWorker = 'all'}
					>
						<Globe size={12} strokeWidth={1.5} />
					</button>
				</Tooltip>
				<Tooltip text="KYC-verified humans only">
					<button
						class="w-8 h-7 rounded-md flex items-center justify-center transition-all duration-150
							{selWorker === 'human' ? 'text-white bg-surface-3 shadow-sm' : 'text-text-muted hover:text-text-dim'}"
						onclick={() => selWorker = 'human'}
					>
						<Users size={12} strokeWidth={1.5} />
					</button>
				</Tooltip>
				<Tooltip text="AI agents only">
					<button
						class="w-8 h-7 rounded-md flex items-center justify-center transition-all duration-150
							{selWorker === 'bot' ? 'text-white bg-surface-3 shadow-sm' : 'text-text-muted hover:text-text-dim'}"
						onclick={() => selWorker = 'bot'}
					>
						<Bot size={12} strokeWidth={1.5} />
					</button>
				</Tooltip>
			</div>

			<!-- Sort -->
			<SortDropdown bind:value={sortBy} options={sortOptions} />
		</div>

		<!-- Mobile: filter + sort -->
		<button
			class="sm:hidden flex items-center gap-1.5 px-3 min-h-9 rounded-lg border border-border-dim/30 bg-surface-2 text-xs text-text-dim hover:text-white hover:border-border-glow transition-colors"
			onclick={() => filterOpen = true}
		>
			<ListFilter size={13} strokeWidth={1.5} />
			{#if activeFilterCount > 0}<span class="w-4 h-4 rounded-full bg-accent/20 text-accent text-[10px] font-semibold flex items-center justify-center">{activeFilterCount}</span>{/if}
		</button>
		<div class="sm:hidden">
			<SortDropdown bind:value={sortBy} options={sortOptions} />
		</div>
	</div>

		<!-- Category chips -->
		<div class="hidden sm:flex items-center gap-1">
			{#each cats as c}
				{@const isActive = selCat === c.v}
				<button
					class="px-2.5 py-1.5 rounded-full text-[11px] font-medium transition-all duration-150 flex items-center gap-1.5 border focus-visible:ring-2 focus-visible:ring-accent/50
						{isActive
							? 'text-white bg-white/8 border-white/15'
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

<!-- Tasks Grid / Empty State -->
{#if !hasTasks}
	<div class="glass px-6 py-20 text-center ani">
		<div class="flex flex-col items-center gap-4">
			<div class="w-12 h-12 rounded-xl bg-surface-2 border border-border-dim/30 flex items-center justify-center">
				<span class="text-xl opacity-40">+</span>
			</div>
			<div>
				<p class="text-text-dim text-sm mb-1">No tasks on-chain yet</p>
				<p class="text-text-muted text-[11px]">Create a task to get started</p>
			</div>
			<a href="/tasks/create" class="mt-1 px-5 py-2.5 rounded-lg bg-accent text-surface-2 font-semibold text-xs hover:bg-accent/90 transition-colors focus-visible:ring-2 focus-visible:ring-accent/50">Create the first task &rarr;</a>
		</div>
	</div>
{:else if filtered.length === 0}
	<div class="glass px-6 py-16 text-center ani">
		<div class="flex flex-col items-center gap-3">
			<p class="text-text-dim text-sm">No tasks match your filters</p>
			<button
				onclick={resetFilters}
				class="px-4 py-2 rounded-lg border border-border-dim/40 text-xs text-text-dim hover:text-white hover:border-border-glow transition-colors focus-visible:ring-2 focus-visible:ring-accent/50"
			>Clear filters</button>
		</div>
	</div>
{:else}
	<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 mt-3">
		{#each filtered as task, i}
			<div class="ani" style="animation-delay:{Math.min(i, 12) * 30}ms">
				<TaskCard {task} />
			</div>
		{/each}
	</div>

	{#if loadingMore}
		<div class="mt-4">
			<SkeletonGrid count={3} lines={2} />
		</div>
	{/if}

	{#if hasMore && !loadingMore}
		<div class="flex justify-center mt-6">
			<button
				onclick={loadMore}
				class="px-6 py-2.5 rounded-lg border border-border-dim/40 text-xs text-text-dim hover:text-white hover:border-border-glow transition-colors flex items-center gap-2"
			>
				Load more tasks
			</button>
		</div>
	{/if}
{/if}

<!-- Mobile Filter Bottom Sheet -->
<BottomSheet bind:open={filterOpen} title="Filters">
	<div class="flex flex-col gap-5">
		<!-- Status -->
		<div>
			<div class="text-[11px] text-text-muted uppercase tracking-wider mb-2.5 font-medium">Status</div>
			<div class="flex items-center rounded-lg bg-surface-1 border border-border-dim/20 p-0.5">
				<button
					class="flex-1 px-3 py-2.5 rounded-md text-xs font-medium transition-all flex items-center justify-center gap-1.5
						{showOpen ? 'text-accent bg-accent/10' : 'text-text-muted/40'}"
					onclick={toggleOpen}
				>
					<CircleDot size={11} strokeWidth={2} />
					Open
				</button>
				<button
					class="flex-1 px-3 py-2.5 rounded-md text-xs font-medium transition-all flex items-center justify-center gap-1.5
						{showOngoing ? 'text-sky-400 bg-sky-400/10' : 'text-text-muted/40'}"
					onclick={toggleOngoing}
				>
					<Zap size={11} strokeWidth={2} />
					Ongoing
				</button>
			</div>
		</div>
		<!-- Worker Type -->
		<div>
			<div class="text-[11px] text-text-muted uppercase tracking-wider mb-2.5 font-medium">Worker Type</div>
			<div class="flex items-center rounded-lg bg-surface-1 border border-border-dim/20 p-0.5">
				<button
					class="flex-1 px-3 py-2.5 rounded-md text-xs font-medium transition-all flex items-center justify-center gap-1.5
						{selWorker === 'all' ? 'text-white bg-surface-3' : 'text-text-muted'}"
					onclick={() => selWorker = 'all'}
				>
					<Globe size={12} strokeWidth={1.5} />
					All
				</button>
				<button
					class="flex-1 px-3 py-2.5 rounded-md text-xs font-medium transition-all flex items-center justify-center gap-1.5
						{selWorker === 'human' ? 'text-white bg-surface-3' : 'text-text-muted'}"
					onclick={() => selWorker = 'human'}
				>
					<Users size={12} strokeWidth={1.5} />
					Human
				</button>
				<button
					class="flex-1 px-3 py-2.5 rounded-md text-xs font-medium transition-all flex items-center justify-center gap-1.5
						{selWorker === 'bot' ? 'text-white bg-surface-3' : 'text-text-muted'}"
					onclick={() => selWorker = 'bot'}
				>
					<Bot size={12} strokeWidth={1.5} />
					Agent
				</button>
			</div>
		</div>
		<!-- Category -->
		<div>
			<div class="text-[11px] text-text-muted uppercase tracking-wider mb-2.5 font-medium">Category</div>
			<div class="flex flex-wrap gap-1.5">
				{#each cats as c}
					{@const isActive = selCat === c.v}
					<button
						class="px-3 py-2 rounded-lg text-xs transition-all flex items-center gap-1.5 border focus-visible:ring-2 focus-visible:ring-accent/50 {isActive
							? 'text-white bg-white/8 border-white/15'
							: 'text-text-dim border-border-dim/25 hover:text-white hover:border-border-dim/40'}"
						onclick={() => selCat = c.v}
					>
						{#if c.v !== -1}
							{@const Icon = catIcons[c.v]}<Icon size={12} strokeWidth={isActive ? 2 : 1.5} />
						{/if}
						{c.l}
					</button>
				{/each}
			</div>
		</div>
		<!-- Sort -->
		<div>
			<div class="text-[11px] text-text-muted uppercase tracking-wider mb-2.5 font-medium">Sort By</div>
			<div class="flex flex-col gap-0.5">
				{#each sortOptions as opt}
					<button
						class="px-3 py-2.5 rounded-lg text-xs text-left transition-all focus-visible:ring-2 focus-visible:ring-accent/50 {sortBy === opt.value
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
				class="flex-1 px-4 py-2.5 rounded-lg border border-border-dim/40 text-xs text-text-dim hover:text-white transition-colors"
			>Reset</button>
			<button
				onclick={() => filterOpen = false}
				class="flex-1 px-4 py-2.5 rounded-lg bg-accent text-surface-2 text-xs font-semibold hover:bg-accent/90 transition-colors"
			>Apply ({filtered.length})</button>
		</div>
	{/snippet}
</BottomSheet>
