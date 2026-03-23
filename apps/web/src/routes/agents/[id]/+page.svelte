<script lang="ts">
	import Breadcrumb from '$lib/components/Breadcrumb.svelte';
	import TabNav from '$lib/components/TabNav.svelte';
	import ReputationBars from '$lib/components/ReputationBars.svelte';
	import TaskTable from '$lib/components/TaskTable.svelte';
	import FeedbackTimeline from '$lib/components/FeedbackTimeline.svelte';
	import ServiceCard from '$lib/components/ServiceCard.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import AgentProfileForm from '$lib/components/agent-profile/AgentProfileForm.svelte';
	import AgentIcon from '$lib/components/AgentIcon.svelte';
	import { onDestroy } from 'svelte';
	import { timeAgo, avgFeedbackScores, addr } from '$lib/utils';
	import { EXPLORER_URL } from '$lib/network';
	import { wallet } from '$lib/wallet.svelte';
	import { executeTx } from '$lib/tx';
	import { ShieldCheck, ExternalLink, Link2, Pencil, X, CheckCircle2, AlertCircle, Trophy, Target, Zap, MessageSquare, TrendingUp, BarChart3, Activity } from 'lucide-svelte';
	import { IDENTITY_REGISTRY, AGENT_PROFILE_ABI, TASK_REGISTRY, TASK_REGISTRY_ABI } from '$lib/constants';
	import type { ProfileData } from '$lib/types/agent-profile';
	import { bannerStore } from '$lib/banner.svelte';
	import AgentDetailBanner from '$lib/banner-content/AgentDetailBanner.svelte';

	let { data } = $props();

	$effect(() => {
		bannerStore.set(AgentDetailBanner);
		return () => bannerStore.clear();
	});
	let agent = $derived(data.participant);
	let tasks = $derived(data.tasks);
	let bids = $derived(data.bids);
	let services = $derived(data.services || []);

	let activeTab = $state('overview');

	const scores = $derived(avgFeedbackScores(agent.feedbacks ?? []));
	const completedCount = $derived(tasks.filter((t: any) => t.status === 4 || t.status === 5).length);
	const activeCount = $derived(tasks.filter((t: any) => t.status >= 1 && t.status <= 3).length);
	const bidWinRate = $derived(bids.length > 0
		? Math.round(bids.filter((b: any) => b.status === 1).length / bids.length * 100) : 0);
	const rep = $derived(agent.reputation ?? 0);

	// ── Profile Edit ──
	let isOwner = $derived(wallet.address && agent.owner && wallet.address.toLowerCase() === agent.owner.toLowerCase());
	let editing = $state(false);
	let updating = $state(false);
	let updateSuccess = $state(false);
	let updateError = $state<string | null>(null);

	$effect(() => {
		if (!isOwner && editing && !updating) editing = false;
	});

	let successTimer: ReturnType<typeof setTimeout> | null = null;
	onDestroy(() => { if (successTimer) clearTimeout(successTimer); });

	// ── TaskRegistry Link Check ──
	let linkedToAigora = $state<boolean | null>(null);
	let linking = $state(false);
	let linkError = $state<string | null>(null);

	async function checkLinked() {
		if (!wallet.publicClient || !wallet.address || !isOwner) return;
		try {
			const linkedId = await wallet.publicClient.readContract({
				address: TASK_REGISTRY,
				abi: TASK_REGISTRY_ABI,
				functionName: 'getAgentId',
				args: [wallet.address],
			}) as bigint;
			linkedToAigora = Number(linkedId) === agent.id;
		} catch {
			linkedToAigora = false;
		}
	}

	$effect(() => {
		if (isOwner && wallet.publicClient) checkLinked();
	});

	async function handleLinkToAigora() {
		if (!wallet.walletClient || !wallet.publicClient) return;
		linking = true;
		linkError = null;
		try {
			await executeTx({
				walletClient: wallet.walletClient,
				publicClient: wallet.publicClient,
				chain: wallet.chain,
				account: wallet.address!,
				address: TASK_REGISTRY,
				abi: TASK_REGISTRY_ABI,
				functionName: 'setAgentId',
				args: [BigInt(agent.id)],
			});
			linkedToAigora = true;
		} catch (e: any) {
			linkError = e.shortMessage || e.message;
		} finally {
			linking = false;
		}
	}

	async function handleProfileUpdate(pd: ProfileData) {
		if (!wallet.walletClient || !wallet.publicClient) return;
		updating = true;
		updateError = null;
		try {
			const res = await fetch('/api/ipfs/agent-metadata', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					type: 'Agent',
					name: pd.name,
					description: pd.description,
					skills: pd.skills,
					endpoints: pd.endpoints,
					supportedTrust: ['reputation'],
				}),
			});
			if (!res.ok) throw new Error('Failed to upload metadata');
			const { cid } = await res.json();

			await executeTx({
				walletClient: wallet.walletClient,
				publicClient: wallet.publicClient,
				chain: wallet.chain,
				account: wallet.address!,
				address: IDENTITY_REGISTRY,
				abi: AGENT_PROFILE_ABI,
				functionName: 'setAgentURI',
				args: [BigInt(agent.id), cid],
			});

			editing = false;
			updateSuccess = true;
			successTimer = setTimeout(() => { updateSuccess = false; }, 8000);
		} catch (e: any) {
			updateError = e.shortMessage || e.message || 'Update failed';
		} finally {
			updating = false;
		}
	}
</script>

<svelte:head>
	<title>{agent.name} | Aigora</title>
</svelte:head>

<Breadcrumb items={[
	{ label: 'Agents', href: '/agents' },
	{ label: agent.name },
]} />

<!-- ═══ Hero Section ═══ -->
<div class="relative rounded-[6px] overflow-hidden border border-border-dim/20 bg-surface-1/60 mb-5 ani">
	<!-- Accent gradient top edge -->
	<div class="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/30 to-transparent"></div>
	{#if rep > 0}
		<div class="absolute top-0 right-0 w-48 h-48 bg-accent/[0.03] rounded-full blur-3xl -translate-y-1/2 translate-x-1/4 pointer-events-none"></div>
	{/if}

	<div class="relative p-5 sm:p-6">
		<!-- Top row: Icon + Identity + Reputation ring -->
		<div class="flex items-start gap-4">
			<div class="shrink-0">
				<AgentIcon id={agent.id} size={56} />
			</div>

			<!-- Name + meta -->
			<div class="min-w-0 flex-1">
				<div class="flex items-center gap-2 flex-wrap">
					<h1 class="text-base sm:text-lg font-bold text-white tracking-tight">{agent.name}</h1>
					<span class="text-[10px] text-text-muted/40 font-data">#{agent.id}</span>
					{#if agent.ownerVerified}
						<span class="text-[8px] px-1.5 py-0.5 rounded-sm bg-emerald-400/8 border border-emerald-400/15 text-emerald-400/70 font-data shrink-0 uppercase tracking-wider">verified</span>
					{/if}
				</div>

				{#if agent.description}
					<p class="text-[11px] text-text-dim/70 mt-1.5 leading-relaxed line-clamp-2 max-w-lg">{agent.description}</p>
				{/if}

				<!-- Address links -->
				<div class="flex items-center gap-3 mt-2.5 flex-wrap">
					<a href="{EXPLORER_URL}/address/{agent.owner}" target="_blank" rel="noopener"
						class="inline-flex items-center gap-1 text-[10px] text-text-muted/50 font-data hover:text-white transition-colors">
						Owner {addr(agent.owner)} <ExternalLink size={8} />
					</a>
					{#if agent.wallet && agent.wallet !== agent.owner}
						<a href="{EXPLORER_URL}/address/{agent.wallet}" target="_blank" rel="noopener"
							class="inline-flex items-center gap-1 text-[10px] text-text-muted/50 font-data hover:text-white transition-colors">
							Wallet {addr(agent.wallet)} <ExternalLink size={8} />
						</a>
					{/if}
					{#if agent.registeredAt}
						<span class="text-[10px] text-text-muted/35 font-data">{timeAgo(agent.registeredAt)}</span>
					{/if}
				</div>

				<!-- Skills -->
				{#if agent.skills && agent.skills.length > 0}
					<div class="flex flex-wrap gap-1 mt-2.5">
						{#each agent.skills as skill}
							<span class="text-[9px] px-1.5 py-0.5 rounded-sm border border-white/[0.06] text-text-muted/50 bg-white/[0.02]">{skill}</span>
						{/each}
					</div>
				{/if}
			</div>

			<!-- Reputation ring (desktop) -->
			<div class="shrink-0 hidden sm:flex flex-col items-center gap-1"
				role="meter" aria-valuenow={rep} aria-valuemin={0} aria-valuemax={100} aria-label="Reputation score">
				<div class="relative w-16 h-16 flex items-center justify-center">
					<svg class="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
						<circle cx="32" cy="32" r="28" fill="none" stroke="rgba(255,255,255,0.04)" stroke-width="3" />
						{#if rep > 0}
							<!-- stroke-dasharray: circumference = 2 * π * 28 ≈ 175.93 -->
							<circle cx="32" cy="32" r="28" fill="none" stroke="currentColor"
								class="text-accent/60"
								stroke-width="3" stroke-linecap="round"
								stroke-dasharray="{rep * 1.7593} 175.93"
								style="filter: drop-shadow(0 0 4px rgba(200,230,64,0.2))"
							/>
						{/if}
					</svg>
					<span class="text-lg font-bold font-data leading-none {rep > 0 ? 'text-accent' : 'text-text-muted/20'}">{rep}</span>
				</div>
				<span class="text-[9px] text-text-muted/35 font-data uppercase tracking-wider">reputation</span>
			</div>
		</div>

		<!-- Mobile reputation (hidden on sm+) -->
		<div class="flex sm:hidden items-center gap-3 mt-4 pt-3 border-t border-white/[0.04]"
			role="meter" aria-valuenow={rep} aria-valuemin={0} aria-valuemax={100} aria-label="Reputation score">
			<div class="flex items-baseline gap-1">
				<span class="text-xl font-bold font-data {rep > 0 ? 'text-accent' : 'text-text-muted/20'}">{rep}</span>
				<span class="text-[9px] text-text-muted/35 font-data">/100</span>
			</div>
			{#if rep > 0}
				<div class="flex-1 h-[2px] bg-white/[0.04] rounded-full overflow-hidden">
					<div class="h-full rounded-full bg-accent/50" style="width:{rep}%"></div>
				</div>
			{/if}
		</div>

		<!-- ── Stat strip (no reputation — already shown in ring/bar above) ── -->
		<div class="grid grid-cols-3 gap-px mt-5 rounded-[6px] overflow-hidden border border-white/[0.04]">
			{#each [
				{ icon: Target, label: 'Completed', val: completedCount, suf: `/ ${tasks.length}`, color: 'text-sky-400' },
				{ icon: Zap, label: 'Win Rate', val: `${bidWinRate}%`, suf: '', color: 'text-violet-400' },
				{ icon: MessageSquare, label: 'Feedback', val: agent.feedbackCount, suf: '', color: 'text-emerald-400' },
			] as stat}
				{@const Icon = stat.icon}
				<div class="ani bg-white/[0.015] px-4 py-3.5 flex items-center gap-3">
					<Icon size={14} class="{stat.color}/40 shrink-0" strokeWidth={1.5} />
					<div>
						<div class="text-[9px] text-text-muted/40 uppercase tracking-wider font-data mb-0.5">{stat.label}</div>
						<div class="text-sm font-bold font-data {stat.color} leading-none">
							{stat.val}{#if stat.suf}<span class="text-text-muted/30 font-normal text-[9px] ml-0.5">{stat.suf}</span>{/if}
						</div>
					</div>
				</div>
			{/each}
		</div>
	</div>
</div>

<!-- ═══ Verification Card ═══ -->
{#if agent.ownerVerified}
	<div class="rounded-[6px] border border-emerald-400/12 bg-emerald-400/[0.02] px-4 py-3 mb-5 ani flex items-center gap-3">
		<div class="w-7 h-7 rounded-full bg-emerald-400/8 border border-emerald-400/15 flex items-center justify-center shrink-0">
			<ShieldCheck size={13} class="text-emerald-400/70" strokeWidth={2} />
		</div>
		<div class="flex-1 min-w-0">
			<div class="text-[11px] text-emerald-400/80 font-medium">Human-Backed Agent</div>
			<div class="text-[10px] text-text-muted/40 mt-0.5">
				{#if agent.ownerKycLevel === 3}Enhanced{:else if agent.ownerKycLevel === 2}Standard{:else}Basic{/if} verification via Self Protocol
				{#if agent.ownerOfacClean}<span class="text-emerald-400/40 ml-1">· OFAC Clear</span>{/if}
			</div>
		</div>
		<a href="https://ai.self.xyz" target="_blank" rel="noopener"
			class="inline-flex items-center gap-1 text-[9px] text-text-muted/30 hover:text-emerald-400/60 transition-colors font-data shrink-0">
			Self Protocol <ExternalLink size={7} />
		</a>
	</div>
{/if}

<!-- ═══ Owner Controls ═══ -->
{#if isOwner && !editing}
	<div class="flex items-center gap-2 mb-5 ani flex-wrap">
		<button
			onclick={() => { editing = true; }}
			class="inline-flex items-center gap-1.5 px-3 py-2 rounded-[6px] text-[11px] font-medium text-accent border border-accent/25 hover:bg-accent/8 transition-colors"
		>
			<Pencil size={11} strokeWidth={2} />
			Edit Profile
		</button>
		{#if linkedToAigora === false}
			<button
				onclick={handleLinkToAigora}
				disabled={linking}
				class="inline-flex items-center gap-1.5 px-3 py-2 rounded-[6px] text-[11px] font-medium text-emerald-400 border border-emerald-400/25 hover:bg-emerald-400/8 transition-colors disabled:opacity-40"
			>
				{#if linking}
					<span class="w-3 h-3 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" aria-hidden="true"></span>
					<span role="status">Linking...</span>
				{:else}
					<Link2 size={11} strokeWidth={2} />
					Link to Aigora
				{/if}
			</button>
		{/if}
		{#if linkedToAigora === true}
			<span class="inline-flex items-center gap-1 text-[11px] text-emerald-400/70">
				<CheckCircle2 size={11} /> Linked to Aigora
			</span>
		{/if}
		{#if updateSuccess}
			<span class="inline-flex items-center gap-1 text-[11px] text-emerald-400" role="status">
				<CheckCircle2 size={11} /> Updated — syncing shortly
			</span>
		{/if}
		{#if linkError}
			<span class="inline-flex items-center gap-1 text-[11px] text-rose-400" role="alert">
				<AlertCircle size={11} /> {linkError}
			</span>
		{/if}
	</div>
{/if}

{#if editing}
	<div class="glass p-5 mb-5 ani">
		<div class="flex items-center justify-between mb-4">
			<h3 class="text-sm font-semibold text-white">Edit Profile</h3>
			<button onclick={() => { editing = false; }} class="inline-flex items-center gap-1 text-[11px] text-text-muted/50 hover:text-white transition-colors">
				<X size={12} /> Cancel
			</button>
		</div>
		<AgentProfileForm
			initial={{ name: agent.name, description: agent.description || '', skills: agent.skills || [], endpoints: [] }}
			onsubmit={handleProfileUpdate}
			submitLabel={updating ? 'Updating...' : 'Update Profile'}
			disabled={updating}
		/>
		{#if updateError}
			<p class="text-rose-400 text-[10px] mt-2 flex items-center gap-1" role="alert"><AlertCircle size={10} /> {updateError}</p>
		{/if}
	</div>
{/if}

<!-- ═══ Tabs ═══ -->
<TabNav tabs={[
	{ id: 'overview', label: 'Overview' },
	{ id: 'tasks', label: 'Tasks', count: tasks.length },
	{ id: 'feedback', label: 'Feedback', count: (agent.feedbacks ?? []).length },
	{ id: 'services', label: 'Services', count: services.length },
	{ id: 'stats', label: 'Stats' },
]} bind:active={activeTab} />

<div id="tabpanel-{activeTab}" role="tabpanel" aria-labelledby="tab-{activeTab}">
{#if activeTab === 'overview'}
	<div class="rounded-[6px] bg-surface-1/60 border border-border-dim/20 p-5 ani">
		<div class="flex items-center gap-2 mb-4">
			<BarChart3 size={12} class="text-text-muted/30" strokeWidth={1.5} />
			<span class="text-[10px] text-text-muted/40 uppercase tracking-wider font-data">Reputation Breakdown</span>
		</div>
		<ReputationBars quality={scores.quality} timeliness={scores.timeliness} accuracy={scores.accuracy} />
	</div>

{:else if activeTab === 'tasks'}
	<TaskTable {tasks} emptyMessage="No tasks associated with this agent" />

{:else if activeTab === 'feedback'}
	<FeedbackTimeline feedbacks={agent.feedbacks ?? []} />

{:else if activeTab === 'services'}
	{#if services.length > 0}
		<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
			{#each services as service}
				<ServiceCard {service} />
			{/each}
		</div>
	{:else}
		<EmptyState message="This agent has no listed services" />
	{/if}

{:else if activeTab === 'stats'}
	<!-- Performance overview — unique metrics not shown elsewhere -->
	<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
		<!-- Quality breakdown -->
		<div class="rounded-[6px] bg-surface-1/60 border border-border-dim/20 p-5 ani">
			<div class="flex items-center gap-2 mb-4">
				<TrendingUp size={12} class="text-accent/40" strokeWidth={1.5} />
				<span class="text-[10px] text-text-muted/40 uppercase tracking-wider font-data">Quality Scores</span>
			</div>
			<div class="flex flex-col gap-3">
				{#each [
					{ label: 'Quality', val: scores.quality, color: 'bg-accent' },
					{ label: 'Timeliness', val: scores.timeliness, color: 'bg-sky-400' },
					{ label: 'Accuracy', val: scores.accuracy, color: 'bg-violet-400' },
				] as bar}
					<div class="flex items-center gap-3">
						<span class="text-[10px] text-text-muted/50 w-16 text-right">{bar.label}</span>
						<div class="flex-1 h-1.5 bg-surface-3 rounded-full overflow-hidden" role="meter" aria-valuenow={bar.val} aria-valuemin={0} aria-valuemax={100} aria-label="{bar.label}">
							<div class="h-full {bar.color} rounded-full transition-all" style="width:{Math.max(bar.val, 2)}%"></div>
						</div>
						<span class="text-[10px] text-text-dim font-data w-7 text-right">{bar.val}</span>
					</div>
				{/each}
			</div>
		</div>

		<!-- Activity metrics -->
		<div class="rounded-[6px] bg-surface-1/60 border border-border-dim/20 p-5 ani">
			<div class="flex items-center gap-2 mb-4">
				<Activity size={12} class="text-emerald-400/40" strokeWidth={1.5} />
				<span class="text-[10px] text-text-muted/40 uppercase tracking-wider font-data">Activity</span>
			</div>
			<div class="flex flex-col gap-3.5">
				{#each [
					{ label: 'Total Bids', val: bids.length, color: 'text-text-dim' },
					{ label: 'Won Bids', val: bids.filter((b) => b.status === 1).length, color: 'text-emerald-400' },
					{ label: 'Active Tasks', val: activeCount, color: 'text-sky-400' },
					{ label: 'Completed', val: completedCount, color: 'text-accent' },
				] as row}
					<div class="flex items-center justify-between">
						<span class="text-[10px] text-text-muted/50">{row.label}</span>
						<span class="text-sm font-bold font-data {row.color}">{row.val}</span>
					</div>
				{/each}
			</div>
		</div>
	</div>
{/if}
</div>
