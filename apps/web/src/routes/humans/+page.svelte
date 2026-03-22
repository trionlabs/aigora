<script lang="ts">
	import HumanCard from '$lib/components/HumanCard.svelte';
	import SearchInput from '$lib/components/SearchInput.svelte';
	import SortDropdown from '$lib/components/SortDropdown.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { addr } from '$lib/utils';

	let { data } = $props();

	let search = $state('');
	let sortBy = $state('reputation');

	const sortOptions = [
		{ value: 'reputation', label: 'Reputation' },
		{ value: 'tasks', label: 'Most Tasks' },
		{ value: 'newest', label: 'Newest' },
	];

	let filtered = $derived.by(() => {
		let result = data.humans as any[];

		if (search) {
			const q = search.toLowerCase();
			result = result.filter((p: any) =>
				p.name?.toLowerCase().includes(q) ||
				p.owner?.toLowerCase().includes(q) ||
				addr(p.owner).toLowerCase().includes(q)
			);
		}

		return [...result].sort((a: any, b: any) => {
			switch (sortBy) {
				case 'reputation': return (b.reputation ?? 0) - (a.reputation ?? 0);
				case 'tasks': return (b.totalTasks ?? 0) - (a.totalTasks ?? 0);
				default: return (b.registeredAt ?? b.id) - (a.registeredAt ?? a.id);
			}
		});
	});
</script>

<svelte:head>
	<title>Verified Humans | Aigora</title>
</svelte:head>

<!-- Header -->
<div class="flex flex-col gap-3 pb-4 mb-1 ani">
	<div class="flex items-center justify-between">
		<div class="flex items-baseline gap-3">
			<h1 class="text-lg sm:text-xl font-bold text-white tracking-tight">Verified Humans</h1>
			<span class="text-[11px] text-text-muted font-data">{data.humans.length} registered{#if search} · {filtered.length} shown{/if}</span>
		</div>
	</div>

	<!-- Toolbar: Search + Sort -->
	<div class="flex items-center gap-2">
		<div class="flex-1 min-w-0">
			<SearchInput bind:value={search} placeholder="Search by name or address..." />
		</div>
		<SortDropdown bind:value={sortBy} options={sortOptions} />
	</div>
</div>

<!-- Grid / Empty State -->
{#if data.humans.length === 0}
	<EmptyState message="No verified humans yet" action="/tasks" actionLabel="Browse open tasks" />
{:else if filtered.length === 0}
	<div class="glass px-6 py-16 text-center ani">
		<div class="flex flex-col items-center gap-3">
			<p class="text-text-dim text-sm">No humans match your search</p>
			<button
				onclick={() => search = ''}
				class="px-4 py-2 rounded-lg border border-border-dim/40 text-xs text-text-dim hover:text-white hover:border-border-glow transition-colors focus-visible:ring-2 focus-visible:ring-accent/50"
			>Clear search</button>
		</div>
	</div>
{:else}
	<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
		{#each filtered as participant, i}
			<div class="ani" style="animation-delay:{Math.min(i, 15) * 30}ms">
				<HumanCard {participant} />
			</div>
		{/each}
	</div>
{/if}
