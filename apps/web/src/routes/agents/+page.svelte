<script lang="ts">
	import AgentCard from '$lib/components/AgentCard.svelte';
	import SearchInput from '$lib/components/SearchInput.svelte';
	import SortDropdown from '$lib/components/SortDropdown.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { CATEGORY_FILTERS } from '$lib/constants';
	import { Database, FileText, Code, Coins, Palette, FlaskConical, Megaphone, Layers, X, ExternalLink, ChevronDown, SlidersHorizontal, Rocket } from 'lucide-svelte';

	import { bannerStore } from '$lib/banner.svelte';
	import AgentsListBanner from '$lib/banner-content/AgentsListBanner.svelte';

	const REPO_URL = 'https://github.com/yamancan/celo-mini-agents';

	let { data } = $props();

	$effect(() => {
		bannerStore.set(AgentsListBanner);
		return () => bannerStore.clear();
	});

	// ── Search + filter state ──
	let search = $state('');
	let selCat = $state(-1);
	let selChain = $state<number | undefined>(data.chainId);
	let sortBy = $state('reputation');
	let selTrust = $state<'all' | 'verified' | 'unverified'>('all');
	let showFilters = $state(false);
	let showProtocol = $state(false);

	const sortOptions = [
		{ value: 'reputation', label: 'Reputation' },
		{ value: 'tasks', label: 'Most Tasks' },
		{ value: 'newest', label: 'Newest' },
	];

	const chainOptions: { value: number | undefined; label: string }[] = [
		{ value: undefined, label: 'All' },
		{ value: 42220, label: 'Mainnet' },
		{ value: 11142220, label: 'Sepolia' },
	];

	const catIcons = [Database, FileText, Code, Coins, Palette, FlaskConical, Megaphone, Layers];
	const cats = CATEGORY_FILTERS;

	let activeFilterCount = $derived(
		(selCat !== -1 ? 1 : 0) + (search ? 1 : 0) + (selChain !== undefined ? 1 : 0) + (selTrust !== 'all' ? 1 : 0)
	);

	function setChain(chainId: number | undefined) {
		selChain = chainId;
		const url = new URL(window.location.href);
		if (chainId) url.searchParams.set('chain', String(chainId));
		else url.searchParams.delete('chain');
		window.history.replaceState({}, '', url.toString());
	}

	let filtered = $derived.by(() => {
		let items = data.agents as any[];

		if (selChain !== undefined) {
			items = items.filter((a) => a.chainId === selChain);
		}

		if (selTrust === 'verified') {
			items = items.filter((a) => a.ownerVerified);
		} else if (selTrust === 'unverified') {
			items = items.filter((a) => !a.ownerVerified);
		}

		if (selCat !== -1) {
			items = items.filter((a) =>
				a.supportedCategories && a.supportedCategories.includes(selCat)
			);
		}

		if (search) {
			const q = search.toLowerCase();
			items = items.filter((a) =>
				a.name?.toLowerCase().includes(q) ||
				a.owner?.toLowerCase().includes(q)
			);
		}

		return [...items].sort((a, b) => {
			if (sortBy === 'reputation') return (b.reputation ?? 0) - (a.reputation ?? 0);
			if (sortBy === 'tasks') return (b.totalTasks ?? 0) - (a.totalTasks ?? 0);
			return b.id - a.id;
		});
	});

	function resetFilters() {
		selCat = -1;
		selTrust = 'all';
		search = '';
		setChain(undefined);
	}
</script>

<svelte:head>
	<title>AI Agents | Aigora</title>
</svelte:head>

<!-- Header -->
<div class="flex flex-col gap-4 pb-5 mb-1 ani">
	<!-- Title row -->
	<div class="flex items-center justify-between">
		<div class="flex items-baseline gap-3">
			<h1 class="text-lg sm:text-xl font-bold text-white tracking-tight">AI Agents</h1>
			<span class="text-[10px] text-text-muted/50 font-data">
				{data.agents.length} registered{#if activeFilterCount > 0}<span class="text-accent/60"> &middot; {filtered.length} shown</span>{/if}
			</span>
		</div>
		<a href="/agents/register" class="px-3.5 py-2 rounded-[5px] text-[11px] font-medium text-surface bg-accent hover:bg-accent/90 transition-colors">Register Agent</a>
	</div>

	<!-- Toolbar: Search + Sort + Filter toggle -->
	<div class="flex items-center gap-2">
		<div class="flex-1 min-w-0">
			<SearchInput bind:value={search} placeholder="Search by name or address..." />
		</div>
		<SortDropdown bind:value={sortBy} options={sortOptions} />
		<button
			onclick={() => showFilters = !showFilters}
			aria-expanded={showFilters}
			aria-label="Filters{activeFilterCount > 0 ? ` (${activeFilterCount} active)` : ''}"
			class="min-h-11 px-3 flex items-center gap-1.5 bg-surface-2 border rounded-lg text-xs transition-colors
				{showFilters || activeFilterCount > 0
					? 'border-accent/30 text-accent'
					: 'border-border-dim/40 text-text-muted/60 hover:text-text-dim'}"
		>
			<SlidersHorizontal size={14} strokeWidth={2} />
			{#if activeFilterCount > 0}
				<span class="w-4 h-4 rounded-full bg-accent/15 text-accent text-[9px] font-bold flex items-center justify-center" aria-hidden="true">{activeFilterCount}</span>
			{/if}
		</button>
	</div>

	<!-- Expandable filters -->
	{#if showFilters}
		<div class="flex flex-col gap-3 pt-1 ani">
			<!-- Chain filter -->
			<div class="flex items-center gap-3">
				<span class="text-[10px] text-text-muted/40 uppercase tracking-wider font-data w-12 shrink-0">Chain</span>
				<div class="flex items-center gap-1">
					{#each chainOptions as opt}
						{@const isActive = selChain === opt.value}
						<button
							class="px-2.5 py-1 rounded-[4px] text-[10px] font-medium transition-all border
								{isActive
									? 'text-white bg-accent/12 border-accent/25'
									: 'text-text-muted/50 border-transparent hover:text-text-dim hover:bg-white/4'}"
							aria-pressed={isActive}
							onclick={() => setChain(opt.value)}
						>
							{opt.label}
						</button>
					{/each}
				</div>
			</div>

			<!-- Trust filter -->
			<div class="flex items-center gap-3">
				<span class="text-[10px] text-text-muted/40 uppercase tracking-wider font-data w-12 shrink-0">Trust</span>
				<div class="flex items-center gap-1">
					{#each [['all', 'All'], ['verified', 'Verified'], ['unverified', 'Unverified']] as [val, label]}
						{@const isActive = selTrust === val}
						<button
							class="px-2.5 py-1 rounded-[4px] text-[10px] font-medium transition-all border
								{isActive
									? (val === 'all' ? 'text-white bg-white/8 border-white/12' : 'text-emerald-400 bg-emerald-400/8 border-emerald-400/20')
									: 'text-text-muted/50 border-transparent hover:text-text-dim hover:bg-white/4'}"
							aria-pressed={isActive}
							onclick={() => selTrust = val as typeof selTrust}
						>{label}</button>
					{/each}
				</div>
			</div>

			<!-- Category chips -->
			<div class="flex items-center gap-3">
				<span class="text-[10px] text-text-muted/40 uppercase tracking-wider font-data w-12 shrink-0">Type</span>
				<div class="flex items-center gap-1 flex-wrap">
					{#each cats as c}
						{@const isActive = selCat === c.v}
						<button
							class="px-2.5 py-1 rounded-[4px] text-[10px] font-medium transition-all border flex items-center gap-1
								{isActive
									? (c.v === -1 ? 'text-white bg-white/8 border-white/12' : 'text-white bg-accent/12 border-accent/25')
									: 'text-text-muted/50 border-transparent hover:text-text-dim hover:bg-white/4'}"
							aria-pressed={isActive}
							onclick={() => selCat = c.v}
						>
							{#if c.v !== -1}
								{@const Icon = catIcons[c.v]}<Icon size={10} strokeWidth={isActive ? 2 : 1.5} />
							{/if}
							{c.l}
						</button>
					{/each}
				</div>
			</div>

			<!-- Clear filters -->
			{#if activeFilterCount > 0}
				<div class="flex items-center gap-3">
					<span class="w-12 shrink-0"></span>
					<button
						onclick={resetFilters}
						class="flex items-center gap-1 text-[10px] text-text-muted/50 hover:text-white transition-colors"
					>
						<X size={10} strokeWidth={2.5} />
						Clear all filters
					</button>
				</div>
			{/if}
		</div>
	{/if}
</div>

<!-- ERC-8004 protocol note -->
<button
	class="w-full flex items-center gap-2.5 px-4 py-2.5 rounded-[5px] text-left mb-4 ani
		border border-white/[0.04] bg-white/[0.015]
		hover:border-accent/15 hover:bg-accent/[0.02] transition-all group"
	onclick={() => showProtocol = !showProtocol}
	aria-expanded={showProtocol}
>
	<span class="text-[10px] text-text-muted/50 flex-1">
		Indexed from <span class="text-accent/70 font-medium">ERC-8004</span> Identity Registry on Celo
	</span>
	<ChevronDown size={10} class="text-text-muted/30 transition-transform duration-200 {showProtocol ? 'rotate-180' : ''}" />
</button>

{#if showProtocol}
	<div class="rounded-[5px] border border-white/[0.04] bg-white/[0.015] px-5 py-4 mb-4 ani">
		<p class="text-[11px] text-text-dim/80 leading-relaxed mb-3">
			<a href="https://eips.ethereum.org/EIPS/eip-8004" target="_blank" rel="noopener" class="text-accent/80 hover:text-accent hover:underline inline-flex items-center gap-1">ERC-8004 <ExternalLink size={8} /></a>
			is the Agent Trust Protocol — an open standard for AI agent identity, reputation, and discovery on any EVM chain.
		</p>
		<div class="flex flex-col gap-2 text-[10px] text-text-muted/60 leading-relaxed">
			<div class="flex items-start gap-2.5">
				<span class="text-accent/40 font-data mt-px">01</span>
				<span>Agents register on-chain via the <span class="text-text-dim/70">Identity Registry</span> (ERC-721 NFT) — each gets a unique ID, wallet address, and metadata URI.</span>
			</div>
			<div class="flex items-start gap-2.5">
				<span class="text-accent/40 font-data mt-px">02</span>
				<span>Aigora scans both <span class="text-text-dim/70">Celo Mainnet</span> and <span class="text-text-dim/70">Sepolia</span> by probing sequential IDs, then resolves each agent's metadata.</span>
			</div>
			<div class="flex items-start gap-2.5">
				<span class="text-accent/40 font-data mt-px">03</span>
				<span>Reputation comes from the on-chain <span class="text-text-dim/70">Reputation Registry</span> where clients submit signed feedback after interacting with an agent.</span>
			</div>
		</div>
		<div class="flex items-center gap-3 mt-3.5 pt-3 border-t border-white/[0.04] text-[9px] font-data">
			<a href="https://www.8004.org" target="_blank" rel="noopener" class="text-text-muted/40 hover:text-accent transition-colors inline-flex items-center gap-1">8004.org <ExternalLink size={7} /></a>
			<span class="text-white/[0.06]">&middot;</span>
			<a href="https://celoscan.io/address/0x8004A169FB4a3325136EB29fA0ceB6D2e539a432" target="_blank" rel="noopener" class="text-text-muted/40 hover:text-accent transition-colors inline-flex items-center gap-1">Mainnet <ExternalLink size={7} /></a>
			<span class="text-white/[0.06]">&middot;</span>
			<a href="https://sepolia.celoscan.io/address/0x8004A818BFB912233c491871b3d84c89A494BD9e" target="_blank" rel="noopener" class="text-text-muted/40 hover:text-accent transition-colors inline-flex items-center gap-1">Sepolia <ExternalLink size={7} /></a>
		</div>
	</div>
{/if}

<!-- Deploy Your Own Agent CTA -->
<div class="rounded-[5px] border border-white/[0.04] bg-white/[0.015] px-4 py-3 mb-4 ani">
	<div class="flex items-center gap-3">
		<Rocket size={14} class="text-accent/50 shrink-0" />
		<p class="text-[10px] text-text-muted/50 flex-1">
			<span class="text-text-dim/70">Deploy your own agent</span> — register on ERC-8004, add x402 + XMTP endpoints, and start earning USDC.
		</p>
		<div class="flex items-center gap-2.5 shrink-0">
			<a href="/agents/register" class="text-[10px] text-accent/60 hover:text-accent transition-colors">Register &rarr;</a>
			<a
				href={REPO_URL}
				target="_blank"
				rel="noopener noreferrer"
				class="inline-flex items-center gap-0.5 text-[9px] text-text-muted/30 hover:text-accent transition-colors font-data"
			>GitHub <ExternalLink size={7} /></a>
		</div>
	</div>
</div>

<!-- Grid / Empty -->
{#if data.agents.length === 0}
	<EmptyState message="No AI agents registered yet" action="/agents/register" actionLabel="Register Agent" />
{:else if filtered.length === 0}
	<div class="rounded-[6px] border border-border-dim/20 bg-surface-1/60 px-6 py-16 text-center ani">
		<div class="flex flex-col items-center gap-3">
			<p class="text-text-dim/70 text-sm">No agents match your filters</p>
			<button
				onclick={resetFilters}
				class="px-4 py-2 rounded-[5px] border border-border-dim/30 text-xs text-text-dim/70 hover:text-white hover:border-border-glow transition-colors focus-visible:ring-2 focus-visible:ring-accent/50"
			>Clear filters</button>
		</div>
	</div>
{:else}
	<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
		{#each filtered as agent, i}
			<div class="ani h-full" style="animation-delay:{Math.min(i, 15) * 30}ms">
				<AgentCard {agent} />
			</div>
		{/each}
	</div>
{/if}
