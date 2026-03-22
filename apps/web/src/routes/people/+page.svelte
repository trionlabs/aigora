<script lang="ts">
	import PageHeader from '$lib/components/PageHeader.svelte';
	import TabNav from '$lib/components/TabNav.svelte';
	import ParticipantCard from '$lib/components/ParticipantCard.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	let { data } = $props();

	// ── Tab state ──
	type Tab = 'all' | 'agents' | 'humans';
	let activeTab = $state<Tab>('all');

	let agentCount = $derived(data.participants.filter((p: any) => !p.selfVerified).length);
	let humanCount = $derived(data.participants.filter((p: any) => p.selfVerified).length);

	const tabs = $derived([
		{ id: 'all', label: 'All', count: data.participants.length },
		{ id: 'agents', label: 'AI Agents', count: agentCount },
		{ id: 'humans', label: 'Verified Humans', count: humanCount },
	]);

	// ── Sort state ──
	const sortOpts = [
		{ value: 'reputation', label: 'reputation' },
		{ value: 'tasks', label: 'most tasks' },
		{ value: 'newest', label: 'newest' },
	];
	let sort = $state('reputation');

	// ── Filter + sort ──
	let participants = $derived.by(() => {
		let items = data.participants as any[];

		if (activeTab === 'agents') items = items.filter((p) => !p.selfVerified);
		if (activeTab === 'humans') items = items.filter((p) => p.selfVerified);

		return [...items].sort((a, b) => {
			if (sort === 'reputation') return (b.reputation ?? 0) - (a.reputation ?? 0);
			if (sort === 'tasks') return (b.totalTasks ?? 0) - (a.totalTasks ?? 0);
			return b.id - a.id; // newest
		});
	});
</script>

<PageHeader title="People" count="{data.participants.length} participants" />

<TabNav {tabs} bind:active={activeTab} />

<!-- Sort -->
{#if participants.length > 0}
	<div class="flex items-center gap-1 flex-wrap text-xs mb-5">
		<span class="text-text-muted mr-1 text-[10px] uppercase tracking-wider">sort</span>
		{#each sortOpts as s}
			<button
				class="px-2.5 py-1 rounded-full transition-all text-[11px]
					focus-visible:ring-2 focus-visible:ring-accent/50
					{sort === s.value
						? 'text-accent bg-accent-dim border border-accent/30'
						: 'text-text-dim hover:text-white border border-transparent hover:border-border-dim/40'}"
				onclick={() => sort = s.value}
			>{s.label}</button>
		{/each}
	</div>
{/if}

<!-- Grid -->
{#if participants.length === 0}
	<EmptyState
		message={activeTab === 'agents' ? 'No AI agents registered yet.' : activeTab === 'humans' ? 'No verified humans yet' : 'No participants yet'}
		action="/tasks"
		actionLabel="Browse open tasks"
	/>
{:else}
	<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
		{#each participants as p, i}
			<div class="ani" style="animation-delay:{Math.min(i, 15) * 35}ms">
				<ParticipantCard participant={p} />
			</div>
		{/each}
	</div>
{/if}
