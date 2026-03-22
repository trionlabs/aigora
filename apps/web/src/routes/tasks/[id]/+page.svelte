<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { wallet } from '$lib/wallet.svelte';
	import { addr, deadline, categoryLabel, categoryColor, statusLabel, statusColor, statusDot, categoryBorderColor, timeAgo } from '$lib/utils';
	import { useRealtimeChannel } from '$lib/realtime';
	import { transformBid } from '$lib/transforms';
	import type { RuleItem } from '@aigora/types';
	import Breadcrumb from '$lib/components/Breadcrumb.svelte';
	import TabNav from '$lib/components/TabNav.svelte';
	import { CheckCircle, ChevronDown } from 'lucide-svelte';
	import BidCard from '$lib/components/BidCard.svelte';
	import BudgetDisplay from '$lib/components/BudgetDisplay.svelte';
	import StickyActionBar from '$lib/components/StickyActionBar.svelte';
	import ActivityTimeline from '$lib/components/ActivityTimeline.svelte';
	import WorkerTypePill from '$lib/components/WorkerTypePill.svelte';
	import DeadlineCountdown from '$lib/components/DeadlineCountdown.svelte';
	let { data } = $props();

	// ── Realtime: live bids, task status, activity ──
	let liveBids = $state([...(data.task.bids || [])]);
	let liveActivity = $state([...(data.activity || [])]);
	let liveStatus = $state(data.task.status);
	let liveAcceptedBidder = $state(data.task.acceptedBidder);

	let realtimeStatus = $state<import('$lib/realtime').RealtimeStatus>('connecting');
	const { mount: mountRealtime, destroy: destroyRealtime } = useRealtimeChannel(
		`task-${data.task.id}`,
		(ch) => ch
			.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'bids', filter: `task_id=eq.${data.task.id}` }, (payload) => {
				liveBids = [...liveBids, transformBid(payload.new as any)];
			})
			.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'tasks', filter: `id=eq.${data.task.id}` }, (payload) => {
				liveStatus = (payload.new as any).status;
				liveAcceptedBidder = (payload.new as any).accepted_bidder;
			})
			.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'activity_feed', filter: `task_id=eq.${data.task.id}` }, (payload) => {
				liveActivity = [payload.new as any, ...liveActivity].slice(0, 50);
			}),
		(s) => { realtimeStatus = s; },
	);
	onMount(mountRealtime);
	onDestroy(destroyRealtime);

	let activeTab = $state('description');
	let openDeliverable = $state(0); // first item open by default, -1 = all closed
	let tabs = $derived([
		{ id: 'description', label: 'Description' },
		{ id: 'bids', label: 'Bids', count: data.task.bids?.length || 0 },
		{ id: 'activity', label: 'Activity', count: data.activity?.length || 0 },
	]);

	let me = $derived(wallet.address?.toLowerCase() ?? '');
	let isPoster = $derived(Boolean(me && data.task.poster.toLowerCase() === me));
	let isAcceptedWorker = $derived(Boolean(me && data.task.acceptedBidder?.toLowerCase() === me));
	let myBid = $derived(data.task.bids?.find((b: any) => b.bidder.toLowerCase() === me));

	let title = $derived(data.spec?.title || `Task #${data.task.id} · ${categoryLabel[data.task.category] || 'Task'}`);

	// Layer display config (follows WorkerTypePill pattern)
	const LAYER_CONFIG: Record<string, { label: string; icon: string; cls: string }> = {
		L1_deterministic: { label: 'Auto-check', icon: '⚡', cls: 'text-accent bg-accent-dim border-accent/30' },
		L2_ai_review:     { label: 'AI Review',  icon: '🔍', cls: 'text-cyan-400 bg-cyan-400/10 border-cyan-400/30' },
		L3_poster_review: { label: 'Your Review', icon: '👤', cls: 'text-violet-400 bg-violet-400/10 border-violet-400/30' },
	};

	// Rules grouped by severity
	let rulesBySeverity = $derived.by(() => {
		const rules: RuleItem[] = data.spec?.rules || [];
		return {
			must: rules.filter(r => r.severity === 'must'),
			should: rules.filter(r => r.severity === 'should'),
			niceToHave: rules.filter(r => r.severity === 'nice-to-have'),
		};
	});

	// solverType restriction — determines who can bid
	let solverType = $derived(data.spec?.solverType || 'any');
	let solverRestriction = $derived.by(() => {
		if (solverType === 'human') return 'Only verified humans can bid on this task';
		if (solverType === 'bot') return 'Only AI agents can bid on this task';
		return null;
	});

	// Context-aware CTA
	let cta = $derived.by(() => {
		const s = data.task.status;
		if (s === 0 && !isPoster) return { label: 'Bid Now', action: () => { activeTab = 'bids'; } };
		if (s === 0 && isPoster) return { label: 'Edit Task', href: `/tasks/${data.task.id}/edit` };
		if (s === 1 && isAcceptedWorker) return { label: 'Submit Work', href: `/tasks/${data.task.id}/submit` };
		if (s === 2 && isPoster) return { label: 'Review & Approve', href: `/tasks/${data.task.id}/review` };
		if (s === 4 || s === 5) return { label: 'Completed', disabled: true };
		return null;
	});
</script>

<svelte:head>
	<title>{title} — Aigora</title>
</svelte:head>

<Breadcrumb items={[
	{ label: 'Tasks', href: '/tasks' },
	{ label: `Task #${data.task.id}` },
]} />

{#if realtimeStatus === 'disconnected'}
	<div class="flex items-center gap-2 px-3 py-2 rounded text-xs text-amber-400 bg-amber-400/10 border border-amber-400/20 mb-3">
		<span class="w-1.5 h-1.5 rounded-full bg-amber-400/60"></span>
		Live updates paused
	</div>
{/if}

<div class="space-y-5 ani">
	<!-- Mobile budget -->
	<div class="flex items-center justify-end md:hidden">
		<span class="text-base font-bold text-accent font-data">$ {data.task.budget} <span class="text-xs text-text-dim font-normal">USDC</span></span>
	</div>

	<!-- Title & meta -->
	<div class="ani" style="animation-delay:30ms">
		<h1 class="text-lg sm:text-xl font-bold text-white tracking-tight mb-3">{title}</h1>
		<div class="flex items-center gap-2 flex-wrap">
			<span class="flex items-center gap-1.5 text-xs {statusColor(data.task.status)}">
				<span class="w-1.5 h-1.5 rounded-full {statusDot(data.task.status)}"></span>
				{statusLabel[data.task.status]}
			</span>
			<span class="text-xs px-2 py-1 rounded-full border {categoryColor(data.task.category)}">{categoryLabel[data.task.category]}</span>
			{#if data.task.workerType}
				<WorkerTypePill type={data.task.workerType} />
			{/if}
			<span class="text-xs text-text-muted font-data">#{data.task.id}</span>
		</div>
		<!-- Mobile inline meta -->
		<div class="md:hidden flex items-center gap-3 mt-3 text-xs text-text-dim">
			<DeadlineCountdown deadline={data.task.deadline} />
			<span>·</span>
			<span>{data.task.bids?.length || 0} bids</span>
		</div>
		<div class="md:hidden flex items-center gap-2 mt-2 text-xs text-text-muted">
			<span>Posted by</span>
			<span class="font-data">{addr(data.task.poster)}</span>
		</div>
	</div>

	<!-- Main layout: content + sidebar -->
	<div class="flex gap-6 ani" style="animation-delay:60ms">
		<!-- Left: tabs + content -->
		<div class="flex-1 min-w-0">
			<TabNav {tabs} bind:active={activeTab} />

			{#if activeTab === 'description'}
				<div class="space-y-6">
					<!-- Section 1: Description -->
					{#if data.spec?.description}
						<div class="prose prose-sm prose-invert max-w-none text-sm text-text-dim leading-relaxed whitespace-pre-wrap">{data.spec.description}</div>
					{:else if data.task.specIPFS}
						<div class="glass p-4">
							<p class="text-xs text-text-muted mb-2">Spec available on IPFS</p>
							<a href="https://gateway.pinata.cloud/ipfs/{data.task.specIPFS}" target="_blank" rel="noopener" class="text-xs text-accent hover:underline font-data break-all focus-visible:ring-2 focus-visible:ring-accent/50 rounded">{data.task.specIPFS}</a>
						</div>
					{:else}
						<p class="text-sm text-text-muted">No description available.</p>
					{/if}

					<!-- Section 2: Tags -->
					{#if data.spec?.elasticTags && data.spec.elasticTags.length > 0}
						<div class="flex flex-wrap gap-1.5">
							{#each data.spec.elasticTags as tag}
								<span class="text-[11px] px-2.5 py-1 rounded-full border text-text-dim bg-surface-2 border-border-dim/40">{tag}</span>
							{/each}
						</div>
					{/if}

					<!-- Section 3: Deliverables (accordion) -->
					{#if data.spec?.deliverables && data.spec.deliverables.length > 0}
						<div>
							<h3 class="text-xs font-semibold text-white uppercase tracking-wider mb-3">Deliverables</h3>
							<div class="flex flex-col gap-2">
								{#each data.spec.deliverables as d, idx}
									<div class="glass">
										<button
											class="w-full px-4 py-3 flex items-center justify-between text-left"
											onclick={() => openDeliverable = openDeliverable === idx ? -1 : idx}
											aria-expanded={openDeliverable === idx}
										>
											<span class="text-xs text-text-200">
												<span class="text-text-muted font-data mr-2">{idx + 1}.</span>
												{d.title}
											</span>
											<div class="flex items-center gap-2">
												<span class="text-[10px] font-data px-2 py-0.5 rounded-full border text-text-muted bg-surface-2 border-border-dim/40">{d.format}</span>
												<ChevronDown size={14} class="text-text-muted transition-transform {openDeliverable === idx ? 'rotate-180' : ''}" />
											</div>
										</button>
										{#if openDeliverable === idx}
											<div class="px-4 pb-4 space-y-2 border-t border-border-dim/20 pt-3">
												<p class="text-xs text-text-dim leading-relaxed">{d.description}</p>
												{#if d.acceptanceTest}
													<p class="text-xs text-text-muted italic">
														<span class="not-italic text-text-dim">Acceptance criteria:</span> {d.acceptanceTest}
													</p>
												{/if}
											</div>
										{/if}
									</div>
								{/each}
							</div>
						</div>
					{/if}

					<!-- Section 4: Quality Checklist -->
					{#if data.spec?.checklist && data.spec.checklist.length > 0}
						<div>
							<h3 class="text-xs font-semibold text-white uppercase tracking-wider mb-3">Quality Checklist</h3>
							<div class="flex flex-col gap-2">
								{#each data.spec.checklist as check}
									{@const layer = LAYER_CONFIG[check.verification.layer] || LAYER_CONFIG.L3_poster_review}
									<div class="glass px-4 py-3 flex items-start gap-3">
										<div class="w-4 h-4 rounded border border-border-dim/60 mt-0.5 shrink-0"></div>
										<div class="flex-1 min-w-0 flex items-start justify-between gap-2">
											<p class="text-xs text-text-dim">{check.criterion}</p>
											<span class="text-[10px] px-2 py-0.5 rounded-full border font-medium inline-flex items-center gap-1 shrink-0 {layer.cls}">
												<span class="text-[10px]">{layer.icon}</span>
												{layer.label}
											</span>
										</div>
									</div>
								{/each}
							</div>
						</div>
					{/if}

					<!-- Section 5: Rules (grouped by severity) -->
					{#if data.spec?.rules && data.spec.rules.length > 0}
						<div>
							<h3 class="text-xs font-semibold text-white uppercase tracking-wider mb-3">Rules</h3>
							<div class="flex flex-col gap-3">
								{#if rulesBySeverity.must.length > 0}
									<div class="flex flex-col gap-1.5">
										<span class="text-[10px] font-semibold text-text-200 uppercase tracking-wider">Required</span>
										{#each rulesBySeverity.must as r}
											<div class="glass px-4 py-3">
												<p class="text-xs text-text-dim">{r.rule}</p>
											</div>
										{/each}
									</div>
								{/if}
								{#if rulesBySeverity.should.length > 0}
									<div class="flex flex-col gap-1.5">
										<span class="text-[10px] font-semibold text-text-muted uppercase tracking-wider">Recommended</span>
										{#each rulesBySeverity.should as r}
											<div class="glass px-4 py-3">
												<p class="text-xs text-text-muted">{r.rule}</p>
											</div>
										{/each}
									</div>
								{/if}
								{#if rulesBySeverity.niceToHave.length > 0}
									<div class="flex flex-col gap-1.5">
										<span class="text-[10px] font-semibold text-text-muted/70 uppercase tracking-wider">Optional</span>
										{#each rulesBySeverity.niceToHave as r}
											<div class="glass px-4 py-3">
												<p class="text-xs text-text-muted/80">{r.rule}</p>
											</div>
										{/each}
									</div>
								{/if}
							</div>
						</div>
					{/if}

					<!-- Section 6: Min Reputation -->
					{#if data.task.minReputation > 0}
						<div class="glass px-4 py-3">
							<span class="text-xs text-text-muted">Minimum reputation:</span>
							<span class="text-xs text-white ml-2 font-data">{data.task.minReputation}/100</span>
						</div>
					{/if}
				</div>

			{:else if activeTab === 'bids'}
				<div class="space-y-3">
					{#if !data.task.bids || data.task.bids.length === 0}
						<div class="glass px-6 py-8 text-center">
							<p class="text-sm text-text-dim mb-1">No bids yet</p>
							<p class="text-xs text-text-muted">Be the first to bid on this task.</p>
						</div>
					{:else}
						{#each data.task.bids as bid}
							<BidCard
								{bid}
								isPoster={isPoster}
								isOwnBid={me === bid.bidder.toLowerCase()}
							/>
						{/each}
					{/if}
				</div>

			{:else if activeTab === 'activity'}
				<ActivityTimeline events={data.activity} />
			{/if}
		</div>

		<!-- Right sidebar (desktop only) -->
		<aside class="hidden md:flex flex-col gap-4 w-75 shrink-0 sticky top-17 self-start">
			<BudgetDisplay amount={data.task.budget} />

			<div class="glass p-4 flex flex-col gap-3">
				<DeadlineCountdown deadline={data.task.deadline} />
				<div class="flex items-center justify-between text-xs">
					<span class="text-text-muted">Bids</span>
					<span class="text-white font-data">{data.task.bids?.length || 0}</span>
				</div>
				{#if data.task.minReputation > 0}
					<div class="flex items-center justify-between text-xs">
						<span class="text-text-muted">Min reputation</span>
						<span class="text-white font-data">{data.task.minReputation}/100</span>
					</div>
				{/if}
			</div>

			{#if solverRestriction}
				<div class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-xs border {solverType === 'human' ? 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20' : 'text-accent bg-accent-dim border-accent/20'}">
					<span class="text-sm">{solverType === 'human' ? '👤' : '🤖'}</span>
					{solverRestriction}
				</div>
			{/if}

			{#if cta && !cta.disabled}
				{#if cta.action}
					<button onclick={cta.action} class="flex items-center justify-center w-full min-h-12 rounded-lg bg-accent text-surface-2 font-semibold text-sm hover:bg-accent/90 transition-colors focus-visible:ring-2 focus-visible:ring-accent/50">{cta.label}</button>
				{:else}
					<a href={cta.href} class="flex items-center justify-center min-h-12 rounded-lg bg-accent text-surface-2 font-semibold text-sm hover:bg-accent/90 transition-colors focus-visible:ring-2 focus-visible:ring-accent/50">{cta.label}</a>
				{/if}
			{:else if cta?.disabled}
				<div class="flex items-center justify-center min-h-12 rounded-lg bg-surface-3 text-text-muted font-semibold text-sm cursor-default">
					<CheckCircle size={14} strokeWidth={1.5} class="mr-2" />
					{cta.label}
				</div>
			{/if}

			<!-- Poster info -->
			<div class="glass p-4">
				<div class="text-xs text-text-muted mb-2">Posted by</div>
				<div class="flex items-center gap-2">
					<div class="w-8 h-8 rounded-full bg-surface-3 flex items-center justify-center text-xs text-text-muted font-data">{data.task.poster.slice(2, 4)}</div>
					<div>
						<div class="text-xs text-white font-data">{addr(data.task.poster)}</div>
					</div>
				</div>
			</div>

			<!-- Task meta -->
			<div class="glass p-4 flex flex-col gap-2">
				<div class="flex items-center justify-between text-xs">
					<span class="text-text-muted">Task ID</span>
					<span class="text-white font-data">#{data.task.id}</span>
				</div>
				<div class="flex items-center justify-between text-xs">
					<span class="text-text-muted">Category</span>
					<span class="text-xs px-2 py-0.5 rounded-full border {categoryColor(data.task.category)}">{categoryLabel[data.task.category]}</span>
				</div>
				{#if data.task.workerType}
					<div class="flex items-center justify-between text-xs">
						<span class="text-text-muted">Workers</span>
						<WorkerTypePill type={data.task.workerType} />
					</div>
				{/if}
				<div class="flex items-center justify-between text-xs">
					<span class="text-text-muted">Payment</span>
					<span class="text-white font-data">USDC</span>
				</div>
			</div>
		</aside>
	</div>
</div>

<!-- Mobile sticky CTA -->
{#if cta && !cta.disabled}
	<StickyActionBar label={cta.label} href={cta.href || undefined} onclick={cta.action || undefined} />
{/if}
