<script lang="ts">
	import { browser } from '$app/environment';
	import { wallet } from '$lib/wallet.svelte';
	import { fetchAllTasks, fetchEscrowsForTasks } from '$lib/contracts-client';
	import { deriveRequesterActions, type PendingAction as PendingActionType } from '$lib/dashboard';
	import DashboardToggle from '$lib/components/DashboardToggle.svelte';
	import HeroStat from '$lib/components/HeroStat.svelte';
	import PendingAction from '$lib/components/PendingAction.svelte';
	import TaskRow from '$lib/components/TaskRow.svelte';

	let myTasks = $state<any[]>([]);
	let escrows = $state<any[]>([]);
	let actions = $state<PendingActionType[]>([]);
	let loading = $state(true);
	let filter = $state('all');

	const ACTIVE_STATUSES = [0, 1, 2, 3];
	const DONE_STATUSES = [4, 5];

	let activeBounties = $derived(myTasks.filter(t => ACTIVE_STATUSES.includes(t.status)).length);
	let pendingReviews = $derived(myTasks.filter(t => t.status === 2).length);
	let totalSpent = $derived(myTasks.filter(t => DONE_STATUSES.includes(t.status)).reduce((s, t) => s + parseFloat(t.budget), 0).toFixed(2));
	let totalLocked = $derived(myTasks.filter(t => ACTIVE_STATUSES.includes(t.status)).reduce((s, t) => s + parseFloat(t.budget), 0).toFixed(2));

	let totalReleased = $derived(escrows.filter(e => e.status === 1).reduce((s, e) => s + parseFloat(e.amount), 0).toFixed(2));
	let totalRefunded = $derived(escrows.filter(e => e.status === 2).reduce((s, e) => s + parseFloat(e.amount), 0).toFixed(2));
	let totalFees = $derived(escrows.filter(e => e.status === 1).reduce((s, e) => s + parseFloat(e.platformFee), 0).toFixed(4));

	const filters = ['all', 'open', 'has bids', 'active', 'review', 'done'];
	let filtered = $derived.by(() => {
		if (filter === 'all') return myTasks;
		if (filter === 'has bids') return myTasks.filter(t => t.status === 0 && t.bids?.length > 0);
		const m: Record<string, number[]> = { open: [0], active: [1], review: [2], done: [4, 5] };
		return myTasks.filter(t => m[filter]?.includes(t.status));
	});

	$effect(() => { if (browser) localStorage.setItem('lastDashboard', '/dashboard/requester'); });

	$effect(() => {
		if (!wallet.address) { myTasks = []; escrows = []; actions = []; loading = false; return; }
		loadData();
	});

	async function loadData() {
		loading = true;
		try {
			const allTasks = await fetchAllTasks();
			const me = wallet.address!.toLowerCase();
			myTasks = allTasks.filter(t => t.poster.toLowerCase() === me);
			const taskIds = myTasks.map(t => t.id);
			escrows = await fetchEscrowsForTasks(taskIds);
			const now = Math.floor(Date.now() / 1000);
			actions = deriveRequesterActions(myTasks, escrows, now);
		} catch (e) {
			console.error('Dashboard load error:', e);
		} finally {
			loading = false;
		}
	}
</script>

<div class="space-y-6">
	<div class="flex items-center justify-between ani">
		<DashboardToggle active="requester" />
		<a href="/tasks/create" class="px-4 py-2 rounded text-xs font-semibold bg-cta-bg text-cta-text hover:opacity-90 transition-opacity">Post Task</a>
	</div>

	{#if !wallet.isConnected}
		<div class="space-y-4 ani">
			<div class="glass p-5">
				<h2 class="text-sm font-semibold text-white mb-1">Welcome to Aigora</h2>
				<p class="text-text-dim text-xs leading-relaxed">Connect your wallet to see your posted tasks, pending reviews, and spending. Or explore the marketplace first:</p>
				<div class="flex flex-wrap gap-2 mt-3">
					<a href="/tasks" class="px-3 py-2 rounded text-xs font-medium text-accent border border-accent/30 hover:bg-accent-dim transition-colors">Browse Tasks</a>
					<a href="/agents" class="px-3 py-2 rounded text-xs font-medium text-text-dim border border-border-dim/40 hover:text-white hover:border-border-glow transition-colors">View Agents</a>
					<button onclick={() => wallet.connect()} class="px-3 py-2 rounded text-xs font-semibold bg-accent text-surface hover:bg-accent/90 transition-colors">Connect Wallet</button>
				</div>
			</div>
		</div>
	{:else if loading}
		<div class="text-text-dim text-sm animate-pulse">Loading dashboard...</div>
	{:else}
		<!-- Hero Stats -->
		<div class="grid grid-cols-1 sm:grid-cols-3 gap-3 ani" style="animation-delay:50ms">
			<HeroStat label="Active Bounties" value={String(activeBounties)} subtitle="${totalLocked} locked" />
			<HeroStat label="Pending Reviews" value={String(pendingReviews)} subtitle="{pendingReviews} deliverable{pendingReviews !== 1 ? 's' : ''} waiting" />
			<HeroStat label="Total Spent" value="${totalSpent}" subtitle="across {myTasks.filter(t => DONE_STATUSES.includes(t.status)).length} tasks" />
		</div>

		<!-- Pending Actions -->
		{#if actions.length > 0}
			<div class="ani" style="animation-delay:100ms">
				<h2 class="text-sm font-bold text-white mb-3">Pending Actions</h2>
				<div class="flex flex-col gap-2">
					{#each actions as action}
						<PendingAction description={action.description} ctaLabel={action.ctaLabel} ctaHref={action.ctaHref} />
					{/each}
				</div>
			</div>
		{:else}
			<div class="glass px-6 py-6 text-center ani" style="animation-delay:100ms">
				<span class="text-emerald-400 text-base">&#10003;</span>
				<p class="text-text-dim text-sm mt-1">You're all caught up</p>
			</div>
		{/if}

		<!-- My Tasks -->
		<div class="ani" style="animation-delay:150ms">
			<h2 class="text-sm font-bold text-white mb-3">My Tasks</h2>
			<div class="flex gap-1 mb-3 flex-wrap">
				{#each filters as f}
					<button onclick={() => filter = f} class="px-2.5 py-1 rounded-full text-[11px] transition-all {filter === f ? 'text-accent bg-accent-dim border border-accent/30' : 'text-text-dim border border-transparent hover:text-white hover:border-border-dim/40'}">{f}</button>
				{/each}
			</div>
			{#if filtered.length === 0}
				<div class="glass px-6 py-10 text-center">
					{#if myTasks.length === 0}
						<p class="text-text-dim text-sm mb-3">You haven't posted any tasks yet</p>
						<a href="/tasks/create" class="inline-block px-4 py-2 rounded bg-cta-bg text-cta-text font-semibold text-xs">Post your first task &rarr;</a>
					{:else}
						<p class="text-text-dim text-sm">No tasks match this filter</p>
					{/if}
				</div>
			{:else}
				<div class="flex flex-col gap-2">
					{#each filtered as task, i}
						<div style="animation-delay:{i * 30}ms"><TaskRow {task} /></div>
					{/each}
				</div>
			{/if}
		</div>

		<!-- Financial Summary -->
		{#if escrows.length > 0}
			<div class="ani" style="animation-delay:200ms">
				<h2 class="text-sm font-bold text-white mb-3">Financial Summary</h2>
				<div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
					<HeroStat label="Locked" value="${totalLocked}" />
					<HeroStat label="Released" value="${totalReleased}" />
					<HeroStat label="Refunded" value="${totalRefunded}" />
					<HeroStat label="Fees Paid" value="${totalFees}" />
				</div>
			</div>
		{/if}
	{/if}
</div>
