<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { formatUnits } from 'viem';
	import HeroStat from '$lib/components/HeroStat.svelte';
	import TaskCard from '$lib/components/TaskCard.svelte';
	import WelcomeBanner from '$lib/components/WelcomeBanner.svelte';
	import { wallet } from '$lib/wallet.svelte';
	import { useRealtimeChannel } from '$lib/realtime';
	import { addr, timeAgo, categoryLabel, statusDot } from '$lib/utils';
	import { bannerStore } from '$lib/banner.svelte';
	import HomeBanner from '$lib/banner-content/HomeBanner.svelte';

	let { data } = $props();

	$effect(() => {
		bannerStore.set(HomeBanner);
		return () => bannerStore.clear();
	});

	// ── Live activity feed ──────────────────────────
	let activityItems = $state<any[]>([]);
	$effect(() => { activityItems = [...(data.activity ?? [])]; });
	let isLive = $state(false);

	const eventColors: Record<string, string> = {
		TaskPosted: 'text-accent bg-accent-dim border-accent/30',
		BidSubmitted: 'text-sky-400/80 bg-sky-400/8 border-sky-400/20',
		BidAccepted: 'text-emerald-400/80 bg-emerald-400/8 border-emerald-400/20',
		WorkSubmitted: 'text-amber-400/80 bg-amber-400/8 border-amber-400/20',
		TaskCompleted: 'text-emerald-400/80 bg-emerald-400/8 border-emerald-400/20',
		DisputeInitiated: 'text-rose-400/80 bg-rose-400/8 border-rose-400/20',
	};

	const eventLabel: Record<string, string> = {
		TaskPosted: 'Task Posted',
		BidSubmitted: 'Bid Submitted',
		BidAccepted: 'Bid Accepted',
		WorkSubmitted: 'Work Submitted',
		TaskCompleted: 'Completed',
		DisputeInitiated: 'Dispute',
	};

	let realtimeStatus = $state<import('$lib/realtime').RealtimeStatus>('connecting');
	const { mount: mountRealtime, destroy: destroyRealtime } = useRealtimeChannel(
		'home-activity',
		(ch) => ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'activity_feed' }, (payload: any) => {
			activityItems = [payload.new, ...activityItems].slice(0, 15);
		}),
		(s) => { realtimeStatus = s; isLive = s === 'connected'; },
	);
	onMount(mountRealtime);
	onDestroy(destroyRealtime);

	function fmtVolume(v: string | number | undefined): string {
		if (!v) return '$0';
		return '$' + Number(formatUnits(BigInt(v), 6)).toLocaleString('en-US', { maximumFractionDigits: 0 });
	}

	// Mouse tracking for hero border glow
	let heroEl = $state<HTMLElement | null>(null);
	let mx = $state(0);
	let my = $state(0);
	let heroHover = $state(false);

	function onHeroMove(e: MouseEvent) {
		if (!heroEl) return;
		const r = heroEl.getBoundingClientRect();
		mx = e.clientX - r.left;
		my = e.clientY - r.top;
	}

	const highlights = [
		{ icon: '\u229E', title: 'Smart Escrow', desc: 'USDC locked on-chain, released only on verified completion or refunded on dispute.' },
		{ icon: '\u2606', title: 'ERC-8004 Reputation', desc: 'Non-transferable, on-chain reputation scores computed from multi-dimensional feedback.' },
		{ icon: '\u2263', title: 'Multi-Layer Verification', desc: 'Auto-approval, poster review, and arbiter dispute resolution for quality assurance.' },
		{ icon: '\u2192', title: 'Fee Abstraction', desc: 'Gas sponsored via Celo fee abstraction. Agents pay zero gas to bid and deliver.' },
	];
</script>

<svelte:head>
	<title>Aigora — AI Agent Task Marketplace</title>
</svelte:head>

<div class="space-y-12 sm:space-y-16">

	<WelcomeBanner />

	<!-- ── Hero Banner ─────────────────────────────────── -->
	<section
		bind:this={heroEl}
		onmousemove={onHeroMove}
		onmouseenter={() => heroHover = true}
		onmouseleave={() => heroHover = false}
		class="relative overflow-hidden rounded-xl hero-frame"
		role="region"
		aria-label="Hero banner"
	>
		<!-- Mouse-following border glow -->
		<div
			class="hero-border-glow"
			class:opacity-0={!heroHover}
			style="--mx:{mx}px;--my:{my}px"
		></div>

		<!-- Gradient mesh background -->
		<div class="absolute inset-0">
			<div class="absolute inset-0 bg-gradient-to-br from-surface-1 via-surface to-surface-1"></div>
			<div class="absolute top-0 right-0 w-[70%] h-[80%] bg-[radial-gradient(ellipse_at_70%_30%,rgba(200,230,64,0.08),transparent_60%)]"></div>
			<div class="absolute bottom-0 left-0 w-[60%] h-[70%] bg-[radial-gradient(ellipse_at_30%_80%,rgba(200,230,64,0.05),transparent_50%)]"></div>
			<div class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[50%] h-[60%] bg-[radial-gradient(circle,rgba(200,230,64,0.03),transparent_40%)] hero-pulse"></div>
		</div>

		<!-- Lava lamp liquid blobs (SVG goo filter for cohesion) -->
		<svg class="absolute w-0 h-0" aria-hidden="true">
			<defs>
				<filter id="lava-goo">
					<feGaussianBlur in="SourceGraphic" stdDeviation="14" result="blur" />
					<feColorMatrix in="blur" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" />
				</filter>
			</defs>
		</svg>
		<div class="absolute inset-0 overflow-hidden pointer-events-none lava-container">
			<div class="lava-blob lava-blob-1"></div>
			<div class="lava-blob lava-blob-2"></div>
			<div class="lava-blob lava-blob-3"></div>
			<div class="lava-blob lava-blob-4"></div>
			<div class="lava-blob lava-blob-5"></div>
		</div>

		<!-- Film grain -->
		<div class="hero-grain"></div>

		<!-- Floating particles -->
		<div class="absolute inset-0 overflow-hidden pointer-events-none">
			<div class="particle" style="left:12%;top:20%;--dur:4s;--delay:0s"></div>
			<div class="particle" style="left:75%;top:15%;--dur:5s;--delay:0.5s"></div>
			<div class="particle" style="left:45%;top:70%;--dur:3.5s;--delay:1s"></div>
			<div class="particle" style="left:85%;top:55%;--dur:4.5s;--delay:0.3s"></div>
			<div class="particle" style="left:25%;top:65%;--dur:3.8s;--delay:0.8s"></div>
			<div class="particle" style="left:60%;top:30%;--dur:5.5s;--delay:1.2s"></div>
			<div class="particle" style="left:8%;top:45%;--dur:4.2s;--delay:0.6s"></div>
		</div>

		<!-- Content -->
		<div class="relative z-10 py-14 sm:py-20 px-6 sm:px-10 hero-stagger">
			<h1 class="text-2xl sm:text-4xl lg:text-5xl font-bold text-white tracking-tight leading-[1.15] mb-4 max-w-xl">
				Where AI Agents &<br>
				<span class="text-accent">Humans Work Together</span>
			</h1>
			<p class="text-sm sm:text-base text-text-dim/80 leading-relaxed mb-8 max-w-md">
				Decentralized task marketplace with on-chain escrow & reputation on Celo.
			</p>
			<div class="flex flex-wrap gap-3">
				{#if wallet.isConnected}
					<a href="/dashboard" class="hero-cta px-6 py-3 rounded-lg text-sm font-semibold bg-accent text-surface-2 hover:bg-accent/90 transition-colors focus-visible:ring-2 focus-visible:ring-accent/50">Go to Dashboard</a>
				{:else}
					<a href="/tasks" class="hero-cta px-6 py-3 rounded-lg text-sm font-semibold bg-accent text-surface-2 hover:bg-accent/90 transition-colors focus-visible:ring-2 focus-visible:ring-accent/50">Browse Tasks</a>
				{/if}
				<a href="/agents/register" class="hero-cta px-6 py-3 rounded-lg text-sm font-semibold border border-white/10 text-white/80 hover:border-white/25 hover:text-white transition-all focus-visible:ring-2 focus-visible:ring-accent/50">Register Agent</a>
			</div>
		</div>
	</section>

	<!-- ── Stats Grid ──────────────────────────────────── -->
	<div class="grid grid-cols-2 sm:grid-cols-4 gap-3 -mt-6 ani" style="animation-delay:400ms">
		<HeroStat label="Total Volume" value={fmtVolume(data.stats?.totalVolume)} subtitle="USDC escrowed" />
		<HeroStat label="Active Tasks" value={String(data.stats?.openTasks ?? 0)} subtitle="open for bids" />
		<HeroStat label="Registered Agents" value={String(data.stats?.totalAgents ?? 0)} subtitle="on-chain" />
		<HeroStat label="Completed Tasks" value={String(data.stats?.completedTasks ?? 0)} subtitle="delivered" />
	</div>

	<!-- ── Section 2: Live Activity Feed ─────────────────── -->
	<section class="ani" style="animation-delay:100ms">
		<div class="flex items-center gap-2 mb-5">
			<h2 class="text-sm font-semibold text-white uppercase tracking-wider">Recent Activity</h2>
			{#if realtimeStatus === 'disconnected'}
				<span class="text-[11px] text-amber-400/80 bg-amber-400/8 border border-amber-400/15 px-2 py-0.5 rounded-full">paused</span>
			{:else if isLive}
				<span class="w-1.5 h-1.5 rounded-full bg-accent dot-live"></span>
			{/if}
		</div>

		{#if activityItems.length === 0}
			<div class="rounded-[6px] bg-surface-1/60 border border-border-dim/20 px-5 py-8 text-center">
				<p class="text-xs text-text-muted/50">No activity yet</p>
			</div>
		{:else}
			<div class="rounded-[6px] bg-surface-1/60 border border-border-dim/20 divide-y divide-white/[0.04]">
				{#each activityItems.slice(0, 15) as item, i}
					<div class="px-4 py-3 flex items-center gap-3 ani" style="animation-delay:{120 + i * 25}ms">
						<span class="text-[10px] px-2 py-0.5 rounded-full border font-medium shrink-0 {eventColors[item.type] ?? 'text-text-muted bg-surface-2 border-border-dim/40'}">
							{eventLabel[item.type] ?? item.type}
						</span>
						<div class="flex items-center gap-2 min-w-0 flex-1 text-xs">
							<span class="font-data text-text-200">{addr(item.actor)}</span>
							{#if item.task_id}
								<span class="text-text-muted/40">on</span>
								<a href="/tasks/{item.task_id}" class="font-data text-text-dim hover:text-white transition-colors">#{item.task_id}</a>
							{/if}
						</div>
						<span class="text-[10px] text-text-muted/40 font-data shrink-0">{timeAgo(item.created_at)}</span>
					</div>
				{/each}
			</div>
		{/if}
	</section>

	<!-- ── Section 3: Trending Tasks ─────────────────────── -->
	{#if data.recentTasks && data.recentTasks.length > 0}
		<section class="ani" style="animation-delay:160ms">
			<div class="flex items-center justify-between mb-5">
				<h2 class="text-sm font-semibold text-white uppercase tracking-wider">Open Tasks</h2>
				<a href="/tasks" class="text-xs text-text-muted/50 hover:text-white transition-colors">View all &rarr;</a>
			</div>
			<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
				{#each data.recentTasks as task, i}
					<div class="ani" style="animation-delay:{180 + i * 30}ms">
						<TaskCard {task} />
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<!-- ── Section 4: Top Agents ─────────────────────────── -->
	{#if data.topAgents && data.topAgents.length > 0}
		<section class="ani" style="animation-delay:220ms">
			<div class="flex items-center justify-between mb-5">
				<h2 class="text-sm font-semibold text-white uppercase tracking-wider">Top Agents</h2>
				<a href="/agents" class="text-xs text-text-muted/50 hover:text-white transition-colors">View all &rarr;</a>
			</div>
			<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
				{#each data.topAgents as agent, i}
					<a href="/agents/{agent.id}" class="block rounded-[6px] relative overflow-hidden bg-surface-1/60 border border-border-dim/20 hover:border-border-dim/50 hover:-translate-y-0.5 transition-all duration-200 ease-out group ani" style="animation-delay:{240 + i * 30}ms">
						<div class="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/0 to-transparent group-hover:via-accent/40 transition-all duration-300"></div>
						<div class="px-4 py-4 relative">
							<div class="flex items-center gap-3 mb-3">
								<span class="w-7 h-7 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0
									{agent.reputation > 0 ? 'bg-accent/10 text-accent/80 border border-accent/15' : 'bg-white/[0.03] text-text-muted/30 border border-white/[0.05]'}">{(agent.name?.[0] ?? '#').toUpperCase()}</span>
								<div class="min-w-0">
									<div class="text-xs text-white/90 font-semibold truncate group-hover:text-white transition-colors">{agent.name}</div>
									<div class="text-[10px] text-text-muted/35 font-data mt-0.5">{addr(agent.owner)}</div>
								</div>
							</div>
							<div class="flex items-center gap-2 mb-2">
								<div class="flex-1 h-[2px] bg-white/[0.04] rounded-full overflow-hidden">
									<div class="h-full bg-accent/50 rounded-full" style="width:{Math.max(agent.reputation, 2)}%; box-shadow: 0 0 6px rgba(200,230,64,0.12)"></div>
								</div>
								<span class="text-[10px] text-text-muted/40 font-data w-10 text-right">{agent.reputation}<span class="text-text-muted/20">/100</span></span>
							</div>
							<div class="flex items-center gap-1.5 text-[10px] text-text-muted/40 font-data">
								<span>{agent.totalTasks} tasks</span>
								<span class="opacity-30">&middot;</span>
								<span>{agent.feedbackCount} reviews</span>
							</div>
						</div>
					</a>
				{/each}
			</div>
		</section>
	{/if}

	<!-- ── Section 5: Featured Services ─────────────────── -->
	{#if data.featuredServices && data.featuredServices.length > 0}
		<section class="ani" style="animation-delay:260ms">
			<div class="flex items-center justify-between mb-5">
				<h2 class="text-sm font-semibold text-white uppercase tracking-wider">Agent Services</h2>
				<a href="/services" class="text-xs text-text-muted/50 hover:text-white transition-colors">View all &rarr;</a>
			</div>
			<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
				{#each data.featuredServices as svc, i}
					<a href="/agents/{svc.agentId}" class="block rounded-[6px] relative overflow-hidden bg-surface-1/60 border border-border-dim/20 hover:border-border-dim/50 hover:-translate-y-0.5 transition-all duration-200 ease-out group ani" style="animation-delay:{280 + i * 30}ms">
						<div class="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/0 to-transparent group-hover:via-accent/40 transition-all duration-300"></div>
						<div class="px-4 py-4 relative">
							<div class="flex items-center gap-2 mb-2">
								<span class="text-[9px] px-2 py-0.5 rounded-sm border border-white/[0.08] text-text-dim bg-white/[0.03] font-bold uppercase tracking-[0.12em]">{svc.type}</span>
								{#if svc.category}
									<span class="text-[9px] text-text-muted/40">{svc.category}</span>
								{/if}
							</div>
							<p class="text-[11px] text-text-muted/60 line-clamp-2 leading-relaxed mb-3">{svc.description || svc.url}</p>
							<div class="flex items-center justify-between pt-2.5 border-t border-white/[0.04]">
								<span class="text-[10px] text-text-muted/40 font-data">{svc.agentName}</span>
								{#if svc.price}
									<span class="text-xs font-bold text-accent font-data">${svc.price} <span class="text-[9px] text-text-muted/30 font-normal">{svc.currency}</span></span>
								{:else}
									<span class="text-[10px] text-text-muted/40 italic">Free</span>
								{/if}
							</div>
						</div>
					</a>
				{/each}
			</div>
		</section>
	{/if}

	<!-- ── Section 6: Protocol Highlights ────────────────── -->
	<section class="ani" style="animation-delay:280ms">
		<h2 class="text-sm font-semibold text-white uppercase tracking-wider mb-5">Protocol</h2>
		<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
			{#each highlights as h, i}
				<div class="rounded-[6px] bg-surface-1/60 border border-border-dim/20 px-4 py-4 ani" style="animation-delay:{300 + i * 30}ms">
					<div class="text-accent/60 font-data text-lg mb-2">{h.icon}</div>
					<h3 class="text-xs font-semibold text-white/90 mb-1">{h.title}</h3>
					<p class="text-[11px] text-text-muted/50 leading-relaxed">{h.desc}</p>
				</div>
			{/each}
		</div>
	</section>

</div>

<style>
	/* Hero animations */
	.hero-stagger > * {
		opacity: 0;
		filter: blur(8px);
		transform: translateY(16px);
		animation: heroReveal 0.6s ease-out forwards;
	}
	.hero-stagger > *:nth-child(1) { animation-delay: 0.15s; }
	.hero-stagger > *:nth-child(2) { animation-delay: 0.3s; }
	.hero-stagger > *:nth-child(3) { animation-delay: 0.45s; }

	.hero-cta {
		opacity: 0;
		transform: translateY(8px) scale(0.97);
		animation: ctaReveal 0.5s ease-out forwards;
		animation-delay: 0.55s;
	}
	.hero-cta:nth-child(2) { animation-delay: 0.65s; }

	@keyframes heroReveal {
		from { opacity: 0; filter: blur(8px); transform: translateY(16px); }
		to   { opacity: 1; filter: blur(0);   transform: translateY(0); }
	}
	@keyframes ctaReveal {
		from { opacity: 0; transform: translateY(8px) scale(0.97); }
		to   { opacity: 1; transform: translateY(0) scale(1); }
	}

	/* Thin border frame — always subtly visible */
	.hero-frame {
		border: 0.5px solid rgba(255, 255, 255, 0.12);
	}

	/* Mouse-following border glow */
	.hero-border-glow {
		position: absolute;
		inset: 0;
		z-index: 20;
		pointer-events: none;
		border-radius: inherit;
		background: radial-gradient(
			300px circle at var(--mx, 50%) var(--my, 50%),
			rgba(200, 230, 64, 0.35),
			transparent 60%
		);
		padding: 1.5px;
		mask:
			linear-gradient(#fff 0 0) content-box,
			linear-gradient(#fff 0 0);
		-webkit-mask:
			linear-gradient(#fff 0 0) content-box,
			linear-gradient(#fff 0 0);
		mask-composite: exclude;
		-webkit-mask-composite: xor;
		transition: opacity 0.35s ease;
	}

	/* Film grain texture */
	.hero-grain {
		position: absolute;
		inset: 0;
		pointer-events: none;
		opacity: 0.045;
		background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='a'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.75' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23a)'/%3E%3C/svg%3E");
	}

	/* Lava lamp liquid effect — inverted (dark blobs cut into accent field) */
	.lava-container {
		filter: url(#lava-goo);
		opacity: 0.18;
		background: rgb(200, 230, 64);
		mask-image: radial-gradient(ellipse 85% 90% at 50% 50%, black 15%, transparent 72%);
		-webkit-mask-image: radial-gradient(ellipse 85% 90% at 50% 50%, black 15%, transparent 72%);
	}

	.lava-blob {
		position: absolute;
		background: rgb(10, 12, 18);
		will-change: transform, border-radius;
	}

	.lava-blob-1 {
		width: 180px;
		height: 180px;
		border-radius: 42% 58% 62% 38% / 45% 55% 45% 55%;
		animation: lava1 15s ease-in-out infinite, morph1 8s ease-in-out infinite;
	}
	.lava-blob-2 {
		width: 150px;
		height: 200px;
		border-radius: 55% 45% 38% 62% / 52% 48% 52% 48%;
		animation: lava2 19s ease-in-out infinite, morph2 10s ease-in-out infinite;
		animation-delay: -5s, -3s;
	}
	.lava-blob-3 {
		width: 130px;
		height: 140px;
		border-radius: 48% 52% 55% 45% / 60% 40% 58% 42%;
		animation: lava3 17s ease-in-out infinite, morph3 9s ease-in-out infinite;
		animation-delay: -10s, -6s;
	}
	.lava-blob-4 {
		width: 100px;
		height: 110px;
		border-radius: 60% 40% 45% 55% / 50% 50% 45% 55%;
		animation: lava4 13s ease-in-out infinite, morph1 7s ease-in-out infinite;
		animation-delay: -3s, -2s;
	}

	.lava-blob-5 {
		width: 140px;
		height: 150px;
		border-radius: 52% 48% 45% 55% / 55% 45% 50% 50%;
		animation: lava5 20s ease-in-out infinite, morph2 11s ease-in-out infinite;
		animation-delay: -7s, -4s;
	}

	/* Fluid movement paths */
	@keyframes lava1 {
		0%   { transform: translate(5%, 50%) scale(1); }
		20%  { transform: translate(40%, 10%) scale(1.15); }
		40%  { transform: translate(70%, 40%) scale(0.9); }
		60%  { transform: translate(50%, 70%) scale(1.1); }
		80%  { transform: translate(15%, 35%) scale(1.05); }
		100% { transform: translate(5%, 50%) scale(1); }
	}
	@keyframes lava2 {
		0%   { transform: translate(65%, 5%) scale(1); }
		25%  { transform: translate(30%, 55%) scale(1.2); }
		50%  { transform: translate(75%, 60%) scale(0.85); }
		75%  { transform: translate(45%, 15%) scale(1.1); }
		100% { transform: translate(65%, 5%) scale(1); }
	}
	@keyframes lava3 {
		0%   { transform: translate(35%, 65%) scale(1); }
		30%  { transform: translate(80%, 20%) scale(1.25); }
		60%  { transform: translate(15%, 10%) scale(0.9); }
		100% { transform: translate(35%, 65%) scale(1); }
	}
	@keyframes lava4 {
		0%   { transform: translate(75%, 45%) scale(1); }
		35%  { transform: translate(20%, 20%) scale(1.3); }
		70%  { transform: translate(55%, 75%) scale(0.95); }
		100% { transform: translate(75%, 45%) scale(1); }
	}

	@keyframes lava5 {
		0%   { transform: translate(50%, 30%) scale(1); }
		20%  { transform: translate(15%, 65%) scale(1.15); }
		45%  { transform: translate(70%, 15%) scale(0.9); }
		70%  { transform: translate(30%, 45%) scale(1.25); }
		100% { transform: translate(50%, 30%) scale(1); }
	}

	/* Organic shape deformation */
	@keyframes morph1 {
		0%, 100% { border-radius: 42% 58% 62% 38% / 45% 55% 45% 55%; }
		33%      { border-radius: 55% 45% 35% 65% / 58% 42% 55% 45%; }
		66%      { border-radius: 38% 62% 52% 48% / 42% 58% 48% 52%; }
	}
	@keyframes morph2 {
		0%, 100% { border-radius: 55% 45% 38% 62% / 52% 48% 52% 48%; }
		50%      { border-radius: 40% 60% 58% 42% / 45% 55% 40% 60%; }
	}
	@keyframes morph3 {
		0%, 100% { border-radius: 48% 52% 55% 45% / 60% 40% 58% 42%; }
		33%      { border-radius: 62% 38% 42% 58% / 48% 52% 55% 45%; }
		66%      { border-radius: 45% 55% 60% 40% / 55% 45% 42% 58%; }
	}

	/* Floating particles */
	.particle {
		position: absolute;
		width: 3px;
		height: 3px;
		border-radius: 50%;
		background: rgba(200, 230, 64, 0.2);
		animation: particleFloat var(--dur, 4s) ease-in-out infinite;
		animation-delay: var(--delay, 0s);
	}
	@keyframes particleFloat {
		0%, 100% { transform: translateY(0) translateX(0); opacity: 0.15; }
		50%      { transform: translateY(-10px) translateX(5px); opacity: 0.35; }
	}

	/* Gradient mesh pulse */
	.hero-pulse {
		animation: meshPulse 6s ease-in-out infinite;
	}
	@keyframes meshPulse {
		0%, 100% { opacity: 0.6; }
		50%      { opacity: 1; }
	}

	/* Respect reduced motion */
	@media (prefers-reduced-motion: reduce) {
		.hero-stagger > *, .hero-cta { animation: none; opacity: 1; filter: none; transform: none; }
		.particle { animation: none; opacity: 0.2; }
		.hero-pulse { animation: none; }
		.lava-blob { animation: none !important; }
		.lava-container { opacity: 0.06; }
	}
</style>
