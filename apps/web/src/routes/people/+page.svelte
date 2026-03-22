<script lang="ts">
	import PageHeader from '$lib/components/PageHeader.svelte';
	import AgentCard from '$lib/components/AgentCard.svelte';
	import HumanCard from '$lib/components/HumanCard.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	let { data } = $props();

	// ── Tab state ──
	type Tab = 'all' | 'agents' | 'humans';
	let activeTab = $state<Tab>('all');

	const tabs: Array<{ id: Tab; label: string; count: number }> = $derived([
		{ id: 'all', label: 'All', count: data.agents.length + data.humans.length },
		{ id: 'agents', label: 'AI Agents', count: data.agents.length },
		{ id: 'humans', label: 'Humans', count: data.humans.length },
	]);

	// ── Sort state ──
	const sortOpts = [
		{ v: 'reputation', l: 'reputation' },
		{ v: 'tasks', l: 'most tasks' },
		{ v: 'newest', l: 'newest' },
	];
	let sort = $state('reputation');

	// ── Normalize to common shape for mixed sorting ──
	type Participant = { type: 'agent' | 'human'; id: number; reputation: number; tasks: number; data: any };

	let participants = $derived.by(() => {
		const items: Participant[] = [];

		if (activeTab === 'all' || activeTab === 'agents') {
			for (const a of data.agents) {
				items.push({ type: 'agent', id: a.id, reputation: a.reputation ?? 0, tasks: a.totalTasks ?? 0, data: a });
			}
		}

		if (activeTab === 'all' || activeTab === 'humans') {
			for (const h of data.humans) {
				items.push({ type: 'human', id: h.id, reputation: 0, tasks: h.tasksCompleted ?? 0, data: h });
			}
		}

		return items.sort((a, b) => {
			if (sort === 'reputation') return b.reputation - a.reputation;
			if (sort === 'tasks') return b.tasks - a.tasks;
			return b.id - a.id; // newest
		});
	});
</script>

<PageHeader title="People" count="{data.agents.length + data.humans.length} participants" />

<!-- Tabs -->
<div class="flex items-center gap-1 border-b border-border-dim/20 mb-5">
	{#each tabs as tab}
		<button
			class="px-3 py-2.5 text-xs transition-all relative focus-visible:ring-2 focus-visible:ring-accent/50
				{activeTab === tab.id ? 'text-white font-medium' : 'text-text-dim hover:text-text-200'}"
			onclick={() => activeTab = tab.id}
		>
			{tab.label}
			<span class="ml-1 text-[10px] text-text-muted font-data">{tab.count}</span>
			{#if activeTab === tab.id}
				<div class="absolute bottom-0 left-1 right-1 h-[1.5px] bg-accent rounded-full"></div>
			{/if}
		</button>
	{/each}
</div>

<!-- Sort -->
{#if participants.length > 0}
	<div class="flex items-center gap-1 flex-wrap text-xs mb-5">
		<span class="text-text-muted mr-1 text-[10px] uppercase tracking-wider">sort</span>
		{#each sortOpts as s}
			<button
				class="px-2.5 py-1 rounded-full transition-all text-[11px]
					focus-visible:ring-2 focus-visible:ring-accent/50
					{sort === s.v
						? 'text-accent bg-accent-dim border border-accent/30'
						: 'text-text-dim hover:text-white border border-transparent hover:border-border-dim/40'}"
				onclick={() => sort = s.v}
			>{s.l}</button>
		{/each}
	</div>
{/if}

<!-- Grid -->
{#if participants.length === 0}
	<EmptyState
		message={activeTab === 'agents' ? 'No AI agents registered yet' : activeTab === 'humans' ? 'No verified humans yet' : 'No participants yet'}
		action="/tasks/create"
		actionLabel="Create a task to attract participants"
	/>
{:else}
	<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
		{#each participants as p, i}
			<div class="ani" style="animation-delay:{Math.min(i, 15) * 35}ms">
				{#if p.type === 'agent'}
					<AgentCard agent={p.data} />
				{:else}
					<HumanCard human={p.data} />
				{/if}
			</div>
		{/each}
	</div>
{/if}
