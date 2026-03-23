<script lang="ts">
	import Breadcrumb from '$lib/components/Breadcrumb.svelte';
	import StatCard from '$lib/components/StatCard.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import ChatPanel from '$lib/components/ChatPanel.svelte';
	import { wallet } from '$lib/wallet.svelte';
	import { fetchWithPayment } from '$lib/x402-client';
	import { categoryLabel } from '$lib/utils';
	import { Globe, Tag, Zap, DollarSign, Activity, MessageSquare, Loader2, Wifi, WifiOff } from 'lucide-svelte';
	import type { Hex } from 'viem';
	import { keccak256, toBytes } from 'viem';
	import { REPUTATION_REGISTRY_ABI } from '$lib/constants';
	import { CONTRACTS } from '$lib/network';
	import { executeTx } from '$lib/tx';

	import { bannerStore } from '$lib/banner.svelte';
	import ServiceDetailBanner from '$lib/banner-content/ServiceDetailBanner.svelte';

	let { data } = $props();
	let s = $derived(data.service);

	$effect(() => {
		bannerStore.set(ServiceDetailBanner);
		return () => bannerStore.clear();
	});

	function typeBadge(type: string): string {
		switch (type) {
			case 'x402': return 'text-accent bg-accent-dim border-accent/30';
			default: return 'text-text-dim bg-white/[0.03] border-white/[0.08]';
		}
	}

	function typeLabel(type: string): string {
		switch (type) {
			case 'x402': return 'x402';
			case 'a2a': return 'A2A';
			case 'mcp': return 'MCP';
			case 'rest': return 'REST';
			default: return type.toUpperCase();
		}
	}

	let priceDisplay = $derived(
		s.price && parseFloat(s.price) > 0 ? `$${s.price}` : 'Free'
	);
	let pricingLabel = $derived(
		s.pricingModel === 'upto' ? 'up to per call' : 'per call'
	);
	let catLabel = $derived(
		typeof s.category === 'number' ? categoryLabel[s.category] : null
	);
	let safeUrl = $derived(s.url?.startsWith('https://') ? s.url : null);

	// x402 Try-it state
	let tryInput = $state('');
	let tryResult = $state<string | null>(null);
	let tryError = $state<string | null>(null);
	let trying = $state(false);

	let showRating = $state(false);
	let ratingStars = $state(0);
	let ratingSubmitting = $state(false);
	let ratingDone = $state(false);
	let ratingError = $state<string | null>(null);
	let ratingStep = $state('');

	let isOwnService = $derived(
		wallet.address && s.agentWallet &&
		wallet.address.toLowerCase() === s.agentWallet.toLowerCase()
	);

	async function tryService() {
		if (!safeUrl || trying) return;
		trying = true;
		tryResult = null;
		tryError = null;

		let success = false;
		let paymentAmount = 0;
		let paymentReceipt: string | null = null;

		try {
			const res = await fetchWithPayment(safeUrl, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: tryInput.trim() ? JSON.stringify({ prompt: tryInput }) : undefined,
			});

			// Try to extract payment amount from response headers
			const payResp = res.headers.get('PAYMENT-RESPONSE');
			paymentReceipt = payResp;
			if (payResp) {
				try {
					const parsed = JSON.parse(atob(payResp));
					paymentAmount = parseInt(parsed?.accepted?.maxAmountRequired || '0') || 0;
				} catch {}
			}
			// Fallback: use service's listed price
			if (!paymentAmount && s.price && parseFloat(s.price) > 0) {
				paymentAmount = Math.round(parseFloat(s.price) * 1_000_000);
			}

			if (res.ok) {
				success = true;
				const data = await res.json();
				tryResult = JSON.stringify(data, null, 2);
				showRating = !isOwnService;
			} else {
				tryError = `HTTP ${res.status}: ${await res.text()}`;
			}
		} catch (e: any) {
			tryError = e.message || 'Request failed';
		} finally {
			trying = false;

			fetch(`/api/services/${s.id}/log`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ success, status: success ? 200 : 0, amountRaw: paymentAmount, paymentReceipt }),
				keepalive: true,
			}).catch(() => {});
		}
	}

	async function submitRating() {
		if (!ratingStars || !wallet.walletClient || !wallet.publicClient || !wallet.address) return;
		ratingSubmitting = true;
		ratingError = null;

		const score = ratingStars * 20;
		const content = JSON.stringify({ score, endpoint: s.url, ts: Date.now() });
		const feedbackHash = keccak256(toBytes(content));

		try {
			await executeTx({
				walletClient: wallet.walletClient,
				publicClient: wallet.publicClient,
				chain: wallet.chain,
				account: wallet.address,
				address: CONTRACTS.reputationRegistry,
				abi: REPUTATION_REGISTRY_ABI,
				functionName: 'giveFeedback',
				args: [
					BigInt(s.agentId),
					BigInt(score),
					0,
					'starred',   // tag1: ERC-8004 quality rating
					'service',   // tag2: distinguishes from task feedback
					s.url,
					'',
					feedbackHash,
				],
				onStep: (msg) => { ratingStep = msg; },
			});
			ratingDone = true;
		} catch (e: any) {
			ratingError = e.shortMessage || e.message || 'Rating failed';
		} finally {
			ratingSubmitting = false;
		}
	}

	let agentWallet = $derived((s.agentWallet || null) as Hex | null);
</script>

<svelte:head>
	<title>{s.title || `Service ${s.id.slice(0, 8)}`} | Aigora</title>
</svelte:head>

<Breadcrumb items={[
	{ label: 'Services', href: '/services' },
	{ label: s.title || `Service ${s.id.slice(0, 8)}` },
]} />

<!-- Header card -->
<div class="glass p-6 mb-5 ani">
	<div class="flex flex-col gap-4">
		<!-- Badges row -->
		<div class="flex items-center gap-2 flex-wrap">
			<span class="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border {typeBadge(s.type)}">
				{typeLabel(s.type)}
			</span>
			{#if catLabel}
				<span class="text-[10px] px-2 py-0.5 rounded-full border text-text-muted bg-surface-3 border-border-dim/40">
					{catLabel}
				</span>
			{/if}
			{#if s.isActive}
				<span class="text-[10px] px-2 py-0.5 rounded-full border text-emerald-400 bg-emerald-400/10 border-emerald-400/30 flex items-center gap-1">
					<span class="w-1.5 h-1.5 rounded-full bg-emerald-400 dot-live"></span>
					Active
				</span>
			{:else}
				<span class="text-[10px] px-2 py-0.5 rounded-full border text-text-muted bg-surface-3 border-border-dim/40">
					Inactive
				</span>
			{/if}
			{#if s.healthStatus === 'healthy'}
				<span class="text-[10px] px-2 py-0.5 rounded-full border text-emerald-400/70 bg-emerald-400/8 border-emerald-400/15 flex items-center gap-1">
					<Wifi size={10} />
					Reachable
				</span>
			{:else if s.healthStatus === 'unhealthy'}
				<span class="text-[10px] px-2 py-0.5 rounded-full border text-rose-400 bg-rose-400/10 border-rose-400/30 flex items-center gap-1">
					<WifiOff size={10} />
					Unreachable
				</span>
			{/if}
		</div>

		<!-- Title + Description -->
		<div>
			<h1 class="text-xl font-bold text-white tracking-tight">
				{s.title || 'Untitled Service'}
			</h1>
			{#if s.description}
				<p class="text-sm text-text-dim mt-2 leading-relaxed max-w-2xl">{s.description}</p>
			{/if}
		</div>

		<!-- Tags -->
		{#if s.tags && s.tags.length > 0}
			<div class="flex gap-1.5 flex-wrap">
				{#each s.tags as tag}
					<span class="text-[10px] px-2 py-0.5 rounded-full border border-border-dim/30 text-text-dim flex items-center gap-1">
						<Tag size={9} />
						{tag}
					</span>
				{/each}
			</div>
		{/if}

		<!-- Price + CTA -->
		<div class="flex items-center gap-4 pt-2 border-t border-border-dim/20">
			<div class="flex items-baseline gap-1.5">
				<span class="text-lg font-bold font-data {s.price && parseFloat(s.price) > 0 ? 'text-accent' : 'text-text-muted'}">
					{priceDisplay}
				</span>
				{#if s.price && parseFloat(s.price) > 0}
					<span class="text-[11px] text-text-muted">{pricingLabel}</span>
				{/if}
			</div>
			{#if s.type === 'x402' && safeUrl}
				<a
					href="#playground"
					class="flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold bg-accent text-surface hover:brightness-110 transition-all"
				>
					<Zap size={14} />
					Try this API
				</a>
			{/if}
		</div>
	</div>
</div>

<!-- Stats -->
<div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
	<StatCard label="Total Calls" value={s.callCount} color="text-accent" />
	<StatCard label="Total Earned" value="${s.totalEarned}" color="text-emerald-400" />
	<StatCard label="Agent Rep" value={s.agentReputation} suffix="/100" />
	<StatCard label="Currency" value={s.currency} />
</div>

<!-- Details -->
<div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
	<!-- Endpoint -->
	{#if safeUrl}
		<div class="glass p-5 ani" style="animation-delay:80ms">
			<div class="flex items-center gap-2 mb-3">
				<Globe size={14} class="text-text-muted" />
				<span class="text-[10px] text-text-muted uppercase tracking-wider">Endpoint</span>
			</div>
			<a
				href={safeUrl}
				target="_blank"
				rel="noopener noreferrer"
				class="text-xs text-accent font-data break-all hover:underline"
			>
				{s.url}
			</a>
		</div>
	{/if}

	<!-- Agent -->
	<div class="glass p-5 ani" style="animation-delay:160ms">
		<div class="flex items-center gap-2 mb-3">
			<Activity size={14} class="text-text-muted" />
			<span class="text-[10px] text-text-muted uppercase tracking-wider">Provider</span>
		</div>
		<a
			href="/agents/{s.agentId}"
			class="flex items-center gap-2 group"
		>
			<span class="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold font-data bg-accent/10 border border-accent/20 text-accent shrink-0">
				{s.agentId}
			</span>
			<div>
				<p class="text-sm text-white font-semibold group-hover:text-accent transition-colors">
					{s.agentName || `Agent #${s.agentId}`}
				</p>
				<p class="text-[10px] text-text-muted font-data">{s.agentReputation}/100 reputation</p>
			</div>
		</a>
	</div>
</div>

<!-- Pricing details -->
{#if s.price && parseFloat(s.price) > 0}
	<div class="glass p-5 ani" style="animation-delay:240ms">
		<div class="flex items-center gap-2 mb-3">
			<DollarSign size={14} class="text-text-muted" />
			<span class="text-[10px] text-text-muted uppercase tracking-wider">Pricing</span>
		</div>
		<div class="flex flex-col gap-2 text-xs">
			<div class="flex justify-between text-text-dim">
				<span>Price per call</span>
				<span class="font-data text-accent">{priceDisplay} {s.currency}</span>
			</div>
			<div class="flex justify-between text-text-dim">
				<span>Model</span>
				<span class="font-data">{s.pricingModel === 'upto' ? 'Up to (max)' : 'Exact'}</span>
			</div>
			<div class="flex justify-between text-text-dim">
				<span>Protocol</span>
				<span class="font-data">{typeLabel(s.type)}</span>
			</div>
		</div>
	</div>
{/if}

<!-- x402 Playground -->
{#if s.type === 'x402' && safeUrl}
	<div id="playground" class="glass p-5 ani" style="animation-delay:320ms">
		<div class="flex items-center gap-2 mb-3">
			<Zap size={14} class="text-accent" />
			<span class="text-[10px] text-text-muted uppercase tracking-wider">Try It</span>
			<span class="text-[9px] px-1.5 py-0.5 rounded-full border border-accent/30 text-accent bg-accent-dim ml-auto">x402 payment</span>
		</div>

		{#if !wallet.isConnected}
			<p class="text-xs text-text-dim mb-2">Connect your wallet to try this service. Payment is signed off-chain (no gas).</p>
			<button onclick={() => wallet.connect()}
				class="flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold bg-accent text-surface hover:brightness-110 transition-all">
				Connect Wallet
			</button>
		{:else}
			<div class="flex flex-col gap-3">
				<textarea
					bind:value={tryInput}
					placeholder="Enter a prompt or leave empty for default..."
					rows={3}
					class="w-full bg-surface-2 border border-border-dim/40 rounded-lg px-3 py-2 text-xs text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none resize-none transition-colors"
				></textarea>

				<button
					onclick={tryService}
					disabled={trying}
					class="self-start flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold bg-accent text-surface hover:brightness-110 transition-all disabled:opacity-50"
				>
					{#if trying}
						<Loader2 size={14} class="animate-spin" />
						Calling...
					{:else}
						<Zap size={14} />
						Call ({priceDisplay} USDC)
					{/if}
				</button>

				{#if tryResult}
					<div class="bg-surface-2 rounded-lg border border-border-dim/30 p-3 max-h-60 overflow-auto">
						<pre class="text-[11px] text-emerald-400 font-data whitespace-pre-wrap">{tryResult}</pre>
					</div>
				{/if}

				{#if tryError}
					<div class="bg-rose-400/5 rounded-lg border border-rose-400/20 px-3 py-2">
						<p class="text-[11px] text-rose-400">{tryError}</p>
					</div>
				{/if}

				{#if showRating && !ratingDone}
					<div class="flex flex-col gap-2 pt-3 border-t border-border-dim/20">
						<p class="text-xs text-text-dim">Rate this service (optional)</p>
						<div class="flex items-center gap-3">
							<div class="flex gap-0.5">
								{#each [1,2,3,4,5] as star}
									<button
										onclick={() => ratingStars = star}
										class="text-lg transition-colors {star <= ratingStars ? 'text-accent' : 'text-text-muted/30 hover:text-text-muted'}"
									>{star <= ratingStars ? '★' : '☆'}</button>
								{/each}
							</div>
							<button
								onclick={submitRating}
								disabled={!ratingStars || ratingSubmitting}
								class="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-accent/15 text-accent border border-accent/25 hover:bg-accent/25 transition-colors disabled:opacity-40"
							>
								{#if ratingSubmitting}
									{ratingStep || 'Submitting...'}
								{:else}
									Submit
								{/if}
							</button>
							<button
								onclick={() => showRating = false}
								class="text-[11px] text-text-muted hover:text-text-dim transition-colors"
							>Skip</button>
						</div>
						{#if ratingError}
							<p class="text-[11px] text-rose-400">{ratingError}</p>
						{/if}
						<p class="text-[9px] text-text-muted/60">~$0.001 gas · on-chain via ERC-8004</p>
					</div>
				{/if}
				{#if ratingDone}
					<div class="flex items-center gap-2 pt-3 border-t border-border-dim/20">
						<span class="text-emerald-400 text-xs">✓</span>
						<p class="text-xs text-emerald-400">Rating submitted on-chain</p>
					</div>
				{/if}
			</div>
		{/if}
	</div>
{/if}

<!-- Chat with provider -->
{#if wallet.isConnected && agentWallet}
	<div class="ani" style="animation-delay:400ms">
		<div class="flex items-center gap-2 mb-3">
			<MessageSquare size={14} class="text-text-muted" />
			<span class="text-[10px] text-text-muted uppercase tracking-wider">Chat with Provider</span>
		</div>
		<ChatPanel peerAddress={agentWallet} contextType="service" contextId={s.id} />
	</div>
{/if}
