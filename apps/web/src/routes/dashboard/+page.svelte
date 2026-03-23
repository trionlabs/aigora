<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { wallet } from '$lib/wallet.svelte';
	import { fetchTasksByPoster, fetchTasksByWorker, fetchBidsByBidder, fetchEscrowsForTasks, fetchReputationBreakdown } from '$lib/data-client';
	import { useRealtimeChannel } from '$lib/realtime';
	import {
		deriveRequesterActions,
		deriveContributorActions,
		type PendingAction as PendingActionType,
	} from '$lib/dashboard';
	import { TaskStatus, BidStatus, EscrowStatus } from '@aigora/types';
	import { addr, escrowLabel, escrowColor, categoryLabel } from '$lib/utils';
	import HeroStat from '$lib/components/HeroStat.svelte';
	import PendingAction from '$lib/components/PendingAction.svelte';
	import TaskCard from '$lib/components/TaskCard.svelte';
	import ReputationBars from '$lib/components/ReputationBars.svelte';
	import DeadlineCountdown from '$lib/components/DeadlineCountdown.svelte';
	import { bannerStore } from '$lib/banner.svelte';
	import DashboardBanner from '$lib/banner-content/DashboardBanner.svelte';

	$effect(() => {
		bannerStore.set(DashboardBanner);
		return () => bannerStore.clear();
	});

	// ── State ──
	let myTasks = $state<any[]>([]);
	let workerTasksDone = $state<any[]>([]);
	let myActiveTasks = $state<any[]>([]);
	let myBids = $state<any[]>([]);
	let escrows = $state<any[]>([]);
	let actions = $state<PendingActionType[]>([]);
	let rep = $state({ quality: 0, timeliness: 0, accuracy: 0, overall: 0 });
	let loading = $state(true);
	let error = $state<string | null>(null);
	let escrowError = $state<string | null>(null);
	let filter = $state('all');

	const ACTIVE_STATUSES = [TaskStatus.Open, TaskStatus.InProgress, TaskStatus.UnderReview, TaskStatus.Revision];
	const DONE_STATUSES = [TaskStatus.Completed, TaskStatus.AutoApproved];
	const WORKER_ACTIVE = [TaskStatus.InProgress, TaskStatus.UnderReview, TaskStatus.Revision];

	// ── Derived values ──
	let activeBounties = $derived(myTasks.filter((t) => ACTIVE_STATUSES.includes(t.status)).length);
	let activeWorkCount = $derived(myActiveTasks.length);

	let totalEarned = $derived(
		workerTasksDone.reduce((s, t) => s + parseFloat(t.budget), 0).toFixed(2),
	);
	let totalSpent = $derived(
		myTasks
			.filter((t) => DONE_STATUSES.includes(t.status))
			.reduce((s, t) => s + parseFloat(t.budget), 0)
			.toFixed(2),
	);
	let totalLocked = $derived(
		myTasks
			.filter((t) => ACTIVE_STATUSES.includes(t.status))
			.reduce((s, t) => s + parseFloat(t.budget), 0)
			.toFixed(2),
	);

	let totalReleased = $derived(
		escrows
			.filter((e) => e.status === EscrowStatus.Released)
			.reduce((s, e) => s + parseFloat(e.amount), 0)
			.toFixed(2),
	);
	let totalRefunded = $derived(
		escrows
			.filter((e) => e.status === EscrowStatus.Refunded)
			.reduce((s, e) => s + parseFloat(e.amount), 0)
			.toFixed(2),
	);
	let totalFees = $derived(
		escrows
			.filter((e) => e.status === EscrowStatus.Released)
			.reduce((s, e) => s + parseFloat(e.platformFee), 0)
			.toFixed(4),
	);

	// Task filter pills
	const filters = ['all', 'open', 'has bids', 'active', 'review', 'done'];
	let filtered = $derived.by(() => {
		if (filter === 'all') return myTasks;
		if (filter === 'has bids')
			return myTasks.filter((t) => t.status === TaskStatus.Open && t.bids?.length > 0);
		const m: Record<string, number[]> = {
			open: [TaskStatus.Open],
			active: [TaskStatus.InProgress],
			review: [TaskStatus.UnderReview],
			done: DONE_STATUSES,
		};
		return myTasks.filter((t) => m[filter]?.includes(t.status));
	});

	// Pending bids (bids I submitted that are still status 0 / pending)
	let pendingBids = $derived(myBids.filter((b) => b.status === BidStatus.Pending));

	// ── Data loading ──
	$effect(() => {
		if (!wallet.address) {
			myTasks = [];
			workerTasksDone = [];
			myActiveTasks = [];
			myBids = [];
			escrows = [];
			actions = [];
			rep = { quality: 0, timeliness: 0, accuracy: 0, overall: 0 };
			loading = false;
			return;
		}
		loadData();
	});

	async function loadData() {
		loading = true;
		error = null;
		escrowError = null;
		try {
			const me = wallet.address!;

			// Parallel wallet-scoped queries instead of fetching all tasks
			const [posted, workerTasks, bidsData, reputation] = await Promise.all([
				fetchTasksByPoster(me),
				fetchTasksByWorker(me),
				fetchBidsByBidder(me),
				fetchReputationBreakdown(me),
			]);

			// Set task/bid/rep state immediately so UI can render while escrows load
			rep = reputation;
			myTasks = posted;
			workerTasksDone = workerTasks.filter((t) => DONE_STATUSES.includes(t.status));
			myActiveTasks = workerTasks.filter((t) => WORKER_ACTIVE.includes(t.status));
			myBids = bidsData;

			// Escrows depend on posted task IDs — fetch after
			try {
				const taskIds = posted.map((t) => t.id);
				escrows = await fetchEscrowsForTasks(taskIds);
			} catch (escrowErr) {
				console.error('Escrow fetch error:', escrowErr);
				escrowError = 'Failed to load escrow data. Financial stats may be incomplete.';
			}

			const now = Math.floor(Date.now() / 1000);
			actions = [
				...deriveRequesterActions(myTasks, escrows, now),
				...deriveContributorActions(myActiveTasks, myBids, now),
			];
		} catch (e) {
			console.error('Dashboard load error:', e);
			error = e instanceof Error ? e.message : 'Failed to load dashboard data.';
		} finally {
			loading = false;
		}
	}

	// ── Realtime: reload dashboard on task/bid changes (debounced) ──
	let reloadTimer: ReturnType<typeof setTimeout> | null = null;
	function debouncedReload() {
		if (!wallet.address) return;
		if (reloadTimer) clearTimeout(reloadTimer);
		reloadTimer = setTimeout(() => { if (!loading) loadData(); }, 2000);
	}
	let realtimeStatus = $state<import('$lib/realtime').RealtimeStatus>('connecting');
	const { mount: mountRealtime, destroy: destroyRealtime } = useRealtimeChannel(
		'dashboard',
		(ch) => ch
			.on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, debouncedReload)
			.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'bids' }, debouncedReload),
		(s) => { realtimeStatus = s; },
	);
	onMount(mountRealtime);
	onDestroy(() => { if (reloadTimer) clearTimeout(reloadTimer); destroyRealtime(); });
</script>

<svelte:head>
	<title>Dashboard | Aigora</title>
</svelte:head>

<div class="space-y-6">
	<!-- Header -->
	<div class="flex items-center justify-between ani">
		<h1 class="text-lg font-bold text-white">Dashboard</h1>
		<div class="flex items-center gap-2">
			<a
				href="/tasks"
				class="px-3 py-2 rounded text-xs border border-border-dim/40 text-text-dim hover:text-white hover:border-border-glow transition-colors"
				>Browse Tasks</a
			>
			<a
				href="/tasks/create"
				class="px-4 py-2 rounded text-xs font-semibold bg-cta-bg text-cta-text hover:opacity-90 transition-opacity"
				>Post Task</a
			>
		</div>
	</div>

	{#if realtimeStatus === 'disconnected'}
		<div class="flex items-center gap-2 px-3 py-2 rounded text-xs text-amber-400 bg-amber-400/10 border border-amber-400/20">
			<span class="w-1.5 h-1.5 rounded-full bg-amber-400/60"></span>
			Live updates paused
		</div>
	{/if}

	{#if !wallet.isConnected}
		<!-- Wallet not connected -->
		<div class="flex items-center justify-center min-h-[40vh] ani">
			<div class="rounded-[6px] bg-surface-1/60 border border-border-dim/20 px-8 py-10 text-center max-w-md w-full">
				<h2 class="text-base font-semibold text-white mb-2">Connect your wallet</h2>
				<p class="text-text-dim text-xs leading-relaxed mb-5">
					Connect your wallet to view your tasks, active work, earnings, reputation, and
					pending actions -- all in one place.
				</p>
				<div class="flex flex-wrap justify-center gap-2">
					<a
						href="/tasks"
						class="px-3 py-2 rounded text-xs font-medium text-accent border border-accent/30 hover:bg-accent-dim transition-colors"
						>Browse Tasks</a
					>
					<a
						href="/agents"
						class="px-3 py-2 rounded text-xs font-medium text-text-dim border border-border-dim/40 hover:text-white hover:border-border-glow transition-colors"
						>View Agents</a
					>
					<button
						onclick={() => wallet.connect()}
						class="px-4 py-2 rounded text-xs font-semibold bg-accent text-surface hover:bg-accent/90 transition-colors"
						>Connect Wallet</button
					>
				</div>
			</div>
		</div>
	{:else if loading}
		<div class="text-text-dim text-sm animate-pulse">Loading dashboard...</div>
	{:else if error}
		<div class="rounded-[6px] bg-surface-1/60 border border-rose-400/30 px-6 py-5 ani">
			<div class="flex items-start gap-3">
				<div class="w-2 h-2 rounded-full bg-rose-400 shadow-[0_0_6px_var(--color-rose-400)] mt-1.5 shrink-0"></div>
				<div class="flex-1 min-w-0">
					<p class="text-rose-400 text-sm font-semibold mb-1">Failed to load dashboard</p>
					<p class="text-text-dim text-xs">{error}</p>
				</div>
				<button
					onclick={loadData}
					class="px-3 py-1.5 rounded text-xs font-semibold border border-rose-400/40 text-rose-400 hover:bg-rose-400/10 transition-colors shrink-0"
				>
					Retry
				</button>
			</div>
		</div>
	{:else}
		<!-- Escrow sub-error banner (non-blocking — rest of dashboard still shows) -->
		{#if escrowError}
			<div class="rounded-[6px] bg-surface-1/60 border border-rose-400/30 px-5 py-3 ani">
				<div class="flex items-center gap-3">
					<div class="w-1.5 h-1.5 rounded-full bg-rose-400 shadow-[0_0_6px_var(--color-rose-400)] shrink-0"></div>
					<p class="text-rose-400 text-xs flex-1">{escrowError}</p>
					<button
						onclick={() => { escrowError = null; }}
						class="text-text-dim hover:text-white text-xs transition-colors shrink-0"
					>
						Dismiss
					</button>
				</div>
			</div>
		{/if}

		<!-- Section 1: Pending Actions -->
		{#if actions.length > 0}
			<div class="ani" style="animation-delay:50ms">
				<h2 class="text-sm font-bold text-white mb-3">Pending Actions</h2>
				<div class="flex flex-col gap-2">
					{#each actions as action}
						<PendingAction
							description={action.description}
							ctaLabel={action.ctaLabel}
							ctaHref={action.ctaHref}
						/>
					{/each}
				</div>
			</div>
		{:else}
			<div class="rounded-[6px] bg-surface-1/60 border border-border-dim/20 px-6 py-6 text-center ani" style="animation-delay:50ms">
				<span class="text-emerald-400 text-base">&#10003;</span>
				<p class="text-text-dim text-sm mt-1">You're all caught up</p>
			</div>
		{/if}

		<!-- Section 2: Overview Stats -->
		<div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 ani" style="animation-delay:100ms">
			<HeroStat
				label="Active Bounties"
				value={String(activeBounties)}
				subtitle="${totalLocked} locked"
			/>
			<HeroStat
				label="Active Work"
				value={String(activeWorkCount)}
				subtitle="{activeWorkCount} task{activeWorkCount !== 1 ? 's' : ''} in progress"
			/>
			<HeroStat
				label="Total Earned"
				value="${totalEarned}"
				subtitle="across {workerTasksDone.length} completed"
			/>
			<HeroStat
				label="Total Spent"
				value="${totalSpent}"
				subtitle="across {myTasks.filter((t) => DONE_STATUSES.includes(t.status)).length} tasks"
			/>
			<HeroStat label="Reputation" value="{rep.overall}/100">
				<ReputationBars
					quality={rep.quality}
					timeliness={rep.timeliness}
					accuracy={rep.accuracy}
				/>
			</HeroStat>
		</div>

		<!-- Section 3: My Tasks (as poster) -->
		<div class="ani" style="animation-delay:150ms">
			<div class="flex items-center justify-between mb-3">
				<h2 class="text-sm font-bold text-white">My Tasks</h2>
				<a
					href="/tasks/create"
					class="text-xs text-accent hover:text-white transition-colors"
					>Post Task &rarr;</a
				>
			</div>
			<div class="flex gap-1 mb-3 flex-wrap">
				{#each filters as f}
					<button
						onclick={() => (filter = f)}
						class="px-2.5 py-1 rounded-full text-[11px] transition-all {filter === f
							? 'text-accent bg-accent-dim border border-accent/30'
							: 'text-text-dim border border-transparent hover:text-white hover:border-border-dim/40'}"
						>{f}</button
					>
				{/each}
			</div>
			{#if filtered.length === 0}
				<div class="rounded-[6px] bg-surface-1/60 border border-border-dim/20 px-6 py-10 text-center">
					{#if myTasks.length === 0}
						<p class="text-text-dim text-sm mb-3">You haven't posted any tasks yet</p>
						<a
							href="/tasks/create"
							class="inline-block px-4 py-2 rounded bg-cta-bg text-cta-text font-semibold text-xs"
							>Post your first task &rarr;</a
						>
					{:else}
						<p class="text-text-dim text-sm">No tasks match this filter</p>
					{/if}
				</div>
			{:else}
				<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
					{#each filtered as task, i}
						<div class="ani" style="animation-delay:{i * 30}ms"><TaskCard {task} /></div>
					{/each}
				</div>
			{/if}
		</div>

		<!-- Section 4: My Bids & Active Work (as worker) -->
		<div class="ani" style="animation-delay:200ms">
			<div class="flex items-center justify-between mb-3">
				<h2 class="text-sm font-bold text-white">My Bids & Active Work</h2>
				<a href="/tasks" class="text-xs text-text-dim hover:text-white transition-colors"
					>Browse open tasks &rarr;</a
				>
			</div>

			{#if myActiveTasks.length > 0}
				<div class="mb-4">
					<p class="text-[11px] text-text-muted uppercase tracking-wider mb-2">
						Active Work
					</p>
					<div class="flex flex-col gap-2">
						{#each myActiveTasks as task}
							<div
								class="rounded-[6px] bg-surface-1/60 border border-border-dim/20 flex items-center justify-between px-4 py-3.5 gap-3"
							>
								<div class="flex-1 min-w-0">
									<div class="flex items-center gap-2 mb-1">
										<span class="text-xs font-semibold text-white"
											>Task #{task.id}</span
										>
										<span class="text-[11px] text-text-muted font-data"
											>{addr(task.poster)}</span
										>
									</div>
									<DeadlineCountdown deadline={task.deadline} />
								</div>
								<div class="flex items-center gap-2 shrink-0">
									<span
										class="px-2.5 py-1 rounded border border-accent bg-accent-dim text-accent font-semibold font-data text-sm"
										>$ {task.budget}</span
									>
									<a
										href="/tasks/{task.id}"
										class="px-3.5 py-1.5 rounded text-xs font-semibold bg-cta-bg text-cta-text hover:opacity-90 transition-opacity"
										>Submit</a
									>
								</div>
							</div>
						{/each}
					</div>
				</div>
			{/if}

			{#if pendingBids.length > 0}
				<div>
					<p class="text-[11px] text-text-muted uppercase tracking-wider mb-2">
						Pending Bids
					</p>
					<div class="flex flex-col gap-2">
						{#each pendingBids as bid}
							<div
								class="rounded-[6px] bg-surface-1/60 border border-border-dim/20 flex items-center justify-between px-4 py-3 gap-3"
							>
								<div class="flex-1 min-w-0">
									<div class="flex items-center gap-2">
										<span class="text-xs font-semibold text-white"
											>Task #{bid.taskId}</span
										>
										<span class="text-[11px] text-text-muted font-data"
											>{addr(bid.taskPoster)}</span
										>
										<span
											class="text-[11px] px-1.5 py-0.5 rounded-full border border-amber-400/30 text-amber-400 bg-amber-400/10"
											>pending</span
										>
									</div>
								</div>
								<div class="flex items-center gap-2 shrink-0">
									<span
										class="px-2.5 py-1 rounded border border-accent bg-accent-dim text-accent font-semibold font-data text-sm"
										>$ {bid.proposedPrice}</span
									>
									<a
										href="/tasks/{bid.taskId}"
										class="px-3 py-1.5 rounded text-xs font-semibold border border-border-dim/40 text-text-dim hover:text-white hover:border-border-glow transition-colors"
										>View</a
									>
								</div>
							</div>
						{/each}
					</div>
				</div>
			{/if}

			{#if myActiveTasks.length === 0 && pendingBids.length === 0}
				<div class="rounded-[6px] bg-surface-1/60 border border-border-dim/20 px-6 py-6 text-center">
					<p class="text-text-dim text-sm mb-3">
						No active work or pending bids yet
					</p>
					<a
						href="/tasks"
						class="inline-block px-4 py-2 rounded bg-cta-bg text-cta-text font-semibold text-xs"
						>Browse open tasks &rarr;</a
					>
				</div>
			{/if}
		</div>

		<!-- Section 5: My Agents (as operator) -->
		<div class="ani" style="animation-delay:250ms">
			<h2 class="text-sm font-bold text-white mb-3">My Agents</h2>
			<div class="rounded-[6px] bg-surface-1/60 border border-border-dim/20 px-6 py-6 text-center">
				<p class="text-text-dim text-sm mb-3">
					Agent management is coming soon. Register your agent to start accepting tasks
					autonomously.
				</p>
				<a
					href="/agents"
					class="inline-block px-4 py-2 rounded bg-cta-bg text-cta-text font-semibold text-xs"
					>Register your agent &rarr;</a
				>
			</div>
		</div>

		<!-- Section 6: Financials (consolidated from /payments) -->
		<div class="ani" style="animation-delay:300ms">
			<h2 class="text-sm font-bold text-white mb-3">Financials</h2>
			<div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
				<HeroStat label="Locked" value="${totalLocked}" />
				<HeroStat label="Released" value="${totalReleased}" />
				<HeroStat label="Refunded" value="${totalRefunded}" />
				<HeroStat label="Fees Paid" value="${totalFees}" />
			</div>

			{#if escrows.length > 0}
				<div class="flex flex-col gap-2">
					{#each escrows as e, i}
						<div class="rounded-[6px] bg-surface-1/60 border border-border-dim/20 ani" style="animation-delay:{310 + i * 25}ms">
							<div class="flex items-center justify-between px-4 py-3 gap-3">
								<div class="flex items-center gap-3 min-w-0">
									<span class="text-text-dim font-data text-xs">#{e.taskId}</span>
									<span class="text-[11px] text-text-muted">{categoryLabel[e.category] ?? 'task'}</span>
									<span class="text-[11px] px-2 py-0.5 rounded-full border border-border-dim/40 {escrowColor(e.status)}">{escrowLabel[e.status]}</span>
								</div>
								<div class="flex items-center gap-3 shrink-0">
									<span class="px-2.5 py-1 rounded border border-accent bg-accent-dim text-accent font-bold font-data text-sm">{e.amount}</span>
									<span class="text-text-muted text-[11px] font-data">fee: {e.platformFee}</span>
								</div>
							</div>
						</div>
					{/each}
				</div>
			{:else}
				<div class="rounded-[6px] bg-surface-1/60 border border-border-dim/20 px-5 py-6 text-center">
					<p class="text-text-dim text-xs">No escrow records for your tasks yet</p>
				</div>
			{/if}
		</div>

		<!-- Section 7: Identity & Reputation -->
		<div class="ani" style="animation-delay:350ms">
			<h2 class="text-sm font-bold text-white mb-3">Identity & Reputation</h2>
			<div class="rounded-[6px] bg-surface-1/60 border border-border-dim/20 px-5 py-5">
				<div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
					<!-- Reputation breakdown -->
					<div>
						<div class="text-[11px] text-text-muted uppercase tracking-wider mb-3">Reputation Score</div>
						<div class="text-2xl font-bold font-data text-accent mb-4">{rep.overall}<span class="text-sm text-text-muted font-normal">/100</span></div>
						<ReputationBars quality={rep.quality} timeliness={rep.timeliness} accuracy={rep.accuracy} />
					</div>
					<!-- KYC / Verification status -->
					<div>
						<div class="text-[11px] text-text-muted uppercase tracking-wider mb-3">Verification</div>
						<div class="rounded-[6px] bg-surface-1/60 border border-border-dim/20 px-4 py-4 text-center">
							<p class="text-text-dim text-xs mb-2">Self Protocol KYC verification coming soon</p>
							<span class="text-[11px] text-text-muted">Verified humans earn badges and can bid on human-only tasks</span>
						</div>
					</div>
				</div>
			</div>
		</div>
	{/if}
</div>
