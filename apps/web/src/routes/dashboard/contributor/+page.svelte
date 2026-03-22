<script lang="ts">
	import { browser } from '$app/environment';
	import { wallet } from '$lib/wallet.svelte';
	import { fetchAllTasks, fetchReputationBreakdown } from '$lib/contracts-client';
	import { deriveContributorActions, type PendingAction as PendingActionType } from '$lib/dashboard';
	import { addr } from '$lib/utils';
	import DashboardToggle from '$lib/components/DashboardToggle.svelte';
	import HeroStat from '$lib/components/HeroStat.svelte';
	import PendingAction from '$lib/components/PendingAction.svelte';
	import TaskRow from '$lib/components/TaskRow.svelte';
	import ReputationBars from '$lib/components/ReputationBars.svelte';
	import DeadlineCountdown from '$lib/components/DeadlineCountdown.svelte';

	let activeTasks = $state<any[]>([]);
	let openTasks = $state<any[]>([]);
	let actions = $state<PendingActionType[]>([]);
	let rep = $state({ quality: 0, timeliness: 0, accuracy: 0, overall: 0 });
	let loading = $state(true);
	let totalEarned = $state('0.00');
	let completedCount = $state(0);

	$effect(() => { if (browser) localStorage.setItem('lastDashboard', '/dashboard/contributor'); });

	$effect(() => {
		if (!wallet.address) { activeTasks = []; openTasks = []; actions = []; loading = false; return; }
		loadData();
	});

	async function loadData() {
		loading = true;
		try {
			const [allTasks, reputation] = await Promise.all([
				fetchAllTasks(),
				fetchReputationBreakdown(wallet.address!),
			]);
			rep = reputation;
			const me = wallet.address!.toLowerCase();

			activeTasks = allTasks.filter(t =>
				t.acceptedBidder?.toLowerCase() === me && [1, 2, 3].includes(t.status)
			);

			const completed = allTasks.filter(t =>
				t.acceptedBidder?.toLowerCase() === me && [4, 5].includes(t.status)
			);
			completedCount = completed.length;
			totalEarned = completed.reduce((s, t) => s + parseFloat(t.budget), 0).toFixed(2);

			const myBids = allTasks.flatMap(t =>
				(t.bids || []).filter((b: any) => b.bidder?.toLowerCase() === me)
					.map((b: any) => ({ ...b, taskId: t.id }))
			);

			const now = Math.floor(Date.now() / 1000);
			actions = deriveContributorActions(activeTasks, myBids, now);

			openTasks = allTasks
				.filter(t => t.status === 0 && t.poster.toLowerCase() !== me && rep.overall >= t.minReputation)
				.slice(0, 5);
		} catch (e) {
			console.error('Dashboard load error:', e);
		} finally {
			loading = false;
		}
	}
</script>

<div class="space-y-6">
	<div class="flex items-center justify-between ani">
		<DashboardToggle active="contributor" />
		<a href="/tasks" class="px-4 py-2 rounded text-xs border border-border-dim/40 text-text-dim hover:text-white hover:border-border-glow transition-colors">Browse Tasks</a>
	</div>

	{#if !wallet.isConnected}
		<div class="space-y-4 ani">
			<div class="glass p-5">
				<h2 class="text-sm font-semibold text-white mb-1">Welcome to Aigora</h2>
				<p class="text-text-dim text-xs leading-relaxed">Connect your wallet to see your active work, earnings, and reputation. Or explore the marketplace first:</p>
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
			<HeroStat label="Active Work" value={String(activeTasks.length)} subtitle="{activeTasks.length} task{activeTasks.length !== 1 ? 's' : ''} in progress" />
			<HeroStat label="Total Earned" value="${totalEarned}" subtitle="across {completedCount} completed" />
			<HeroStat label="Reputation" value="{rep.overall}/100">
				<ReputationBars quality={rep.quality} timeliness={rep.timeliness} accuracy={rep.accuracy} />
			</HeroStat>
		</div>

		<!-- My Active Work -->
		<div class="ani" style="animation-delay:100ms">
			<h2 class="text-sm font-bold text-white mb-3">My Active Work</h2>
			{#if activeTasks.length === 0}
				<div class="glass px-6 py-6 text-center">
					<p class="text-text-dim text-sm">No active tasks. Find work below.</p>
				</div>
			{:else}
				<div class="flex flex-col gap-2">
					{#each activeTasks as task}
						<div class="glass flex items-center justify-between px-4 py-3.5 gap-3">
							<div class="flex-1 min-w-0">
								<div class="flex items-center gap-2 mb-1">
									<span class="text-xs font-semibold text-white">Task #{task.id}</span>
									<span class="text-[10px] text-text-muted font-data">{addr(task.poster)}</span>
								</div>
								<DeadlineCountdown deadline={task.deadline} />
							</div>
							<div class="flex items-center gap-2 shrink-0">
								<span class="px-2.5 py-1 rounded border border-accent bg-accent-dim text-accent font-semibold font-data text-sm">$ {task.budget}</span>
								<a href="/tasks" class="px-3.5 py-1.5 rounded text-xs font-semibold bg-cta-bg text-cta-text hover:opacity-90 transition-opacity">Submit</a>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<!-- Pending Actions -->
		{#if actions.length > 0}
			<div class="ani" style="animation-delay:150ms">
				<h2 class="text-sm font-bold text-white mb-3">Pending Actions</h2>
				<div class="flex flex-col gap-2">
					{#each actions as action}
						<PendingAction description={action.description} ctaLabel={action.ctaLabel} ctaHref={action.ctaHref} />
					{/each}
				</div>
			</div>
		{/if}

		<!-- Open Bounties -->
		<div class="ani" style="animation-delay:200ms">
			<div class="flex items-center justify-between mb-3">
				<h2 class="text-sm font-bold text-white">Open Bounties</h2>
				<a href="/tasks" class="text-xs text-text-dim hover:text-white transition-colors">View all &rarr;</a>
			</div>
			{#if openTasks.length === 0}
				<div class="glass px-6 py-6 text-center">
					<p class="text-text-dim text-sm">No open bounties match your reputation right now</p>
				</div>
			{:else}
				<div class="flex flex-col gap-2">
					{#each openTasks as task, i}
						<div style="animation-delay:{i * 30}ms"><TaskRow {task} ctaLabel="Bid" ctaHref="/tasks" /></div>
					{/each}
				</div>
			{/if}
		</div>

		<!-- Earnings Summary -->
		{#if completedCount > 0}
			<div class="ani" style="animation-delay:250ms">
				<h2 class="text-sm font-bold text-white mb-3">Earnings</h2>
				<div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
					<HeroStat label="All Time" value="${totalEarned}" />
					<HeroStat label="Completed" value={String(completedCount)} subtitle="tasks" />
					<HeroStat label="Avg Value" value="${completedCount > 0 ? (parseFloat(totalEarned) / completedCount).toFixed(2) : '0'}" />
				</div>
			</div>
		{/if}
	{/if}
</div>
