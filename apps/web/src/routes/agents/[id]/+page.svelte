<script lang="ts">
	import Breadcrumb from '$lib/components/Breadcrumb.svelte';
	import ProfileHeader from '$lib/components/ProfileHeader.svelte';
	import TabNav from '$lib/components/TabNav.svelte';
	import StatCard from '$lib/components/StatCard.svelte';
	import ReputationBars from '$lib/components/ReputationBars.svelte';
	import TaskTable from '$lib/components/TaskTable.svelte';
	import FeedbackTimeline from '$lib/components/FeedbackTimeline.svelte';
	import ServiceCard from '$lib/components/ServiceCard.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import AgentProfileForm from '$lib/components/agent-profile/AgentProfileForm.svelte';
	import { onMount, onDestroy } from 'svelte';
	import { timeAgo, avgFeedbackScores } from '$lib/utils';
	import { wallet } from '$lib/wallet.svelte';
	import { executeTx } from '$lib/tx';
	import { IDENTITY_REGISTRY, AGENT_PROFILE_ABI, TASK_REGISTRY, TASK_REGISTRY_ABI } from '$lib/constants';
	import type { ProfileData } from '$lib/types/agent-profile';

	let { data } = $props();
	let agent = $derived(data.participant);
	let tasks = $derived(data.tasks);
	let bids = $derived(data.bids);
	let services = $derived(data.services || []);

	let activeTab = $state('overview');

	const scores = $derived(avgFeedbackScores(agent.feedbacks));
	const completedCount = $derived(tasks.filter((t: any) => t.status === 4 || t.status === 5).length);
	const bidWinRate = $derived(bids.length > 0
		? Math.round(bids.filter((b: any) => b.status === 1).length / bids.length * 100) : 0);

	// ── Profile Edit ──
	let isOwner = $derived(wallet.address && agent.owner && wallet.address.toLowerCase() === agent.owner.toLowerCase());
	let editing = $state(false);
	let updating = $state(false);
	let updateSuccess = $state(false);
	let updateError = $state<string | null>(null);

	// Close edit if wallet disconnects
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
			if (!res.ok) throw new Error(await res.text());
			const { cid } = await res.json();

			const hash = await wallet.walletClient.writeContract({
				address: IDENTITY_REGISTRY,
				abi: AGENT_PROFILE_ABI,
				functionName: 'setAgentURI',
				args: [BigInt(agent.id), cid],
				account: wallet.address!,
				chain: wallet.chain,
			});
			await wallet.publicClient.waitForTransactionReceipt({ hash });

			editing = false;
			updateSuccess = true;
			successTimer = setTimeout(() => { updateSuccess = false; }, 5000);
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

<ProfileHeader id={agent.id} name={agent.name} description={agent.description}
	address={agent.owner} walletAddress={agent.wallet}
	registeredAt={timeAgo(agent.registeredAt)} skills={agent.skills}>
	<div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
		<StatCard label="Reputation" value={agent.reputation} suffix="/100" color="text-accent" />
		<StatCard label="Tasks" value={completedCount} suffix="done" />
		<StatCard label="Win Rate" value="{bidWinRate}%" />
		<StatCard label="Feedback" value={agent.feedbackCount} />
	</div>
</ProfileHeader>

<!-- Owner edit controls -->
{#if isOwner && !editing}
	<div class="flex items-center gap-2 mb-4 ani">
		<button
			onclick={() => { editing = true; }}
			class="px-3 py-2 rounded text-xs font-medium text-accent border border-accent/30 hover:bg-accent-dim transition-colors"
		>Edit Profile</button>
		{#if linkedToAigora === false}
			<button
				onclick={handleLinkToAigora}
				disabled={linking}
				class="px-3 py-2 rounded text-xs font-medium text-emerald-400 border border-emerald-400/30 hover:bg-emerald-400/10 transition-colors disabled:opacity-40"
			>
				{#if linking}
					<span class="flex items-center gap-1.5">
						<span class="w-3 h-3 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin"></span>
						Linking...
					</span>
				{:else}
					Link to Aigora Marketplace
				{/if}
			</button>
		{/if}
		{#if linkedToAigora === true}
			<span class="text-xs text-emerald-400/70">Linked to Aigora</span>
		{/if}
		{#if updateSuccess}
			<span class="text-xs text-emerald-400">Profile updated! Chain indexer will sync shortly.</span>
		{/if}
		{#if linkError}
			<span class="text-xs text-rose-400">{linkError}</span>
		{/if}
	</div>
{/if}

{#if editing}
	<div class="glass p-5 mb-5 ani">
		<div class="flex items-center justify-between mb-4">
			<h3 class="text-sm font-semibold text-white">Edit Profile</h3>
			<button onclick={() => { editing = false; }} class="text-xs text-text-muted hover:text-white transition-colors">&times; Cancel</button>
		</div>
		<AgentProfileForm
			initial={{ name: agent.name, description: agent.description || '', skills: agent.skills || [], endpoints: [] }}
			onsubmit={handleProfileUpdate}
			submitLabel={updating ? 'Updating...' : 'Update Profile'}
			disabled={updating}
		/>
		{#if updateError}
			<p class="text-rose-400 text-[10px] mt-2">{updateError}</p>
		{/if}
	</div>
{/if}

<TabNav tabs={[
	{ id: 'overview', label: 'Overview' },
	{ id: 'tasks', label: 'Tasks', count: tasks.length },
	{ id: 'feedback', label: 'Feedback', count: agent.feedbacks.length },
	{ id: 'services', label: 'Services', count: services.length },
	{ id: 'stats', label: 'Stats' },
]} bind:active={activeTab} />

{#if activeTab === 'overview'}
	<ReputationBars quality={scores.quality} timeliness={scores.timeliness} accuracy={scores.accuracy} />

{:else if activeTab === 'tasks'}
	<TaskTable {tasks} emptyMessage="No tasks associated with this agent" />

{:else if activeTab === 'feedback'}
	<FeedbackTimeline feedbacks={agent.feedbacks} />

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
	<div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
		<StatCard label="Avg Quality" value={scores.quality} suffix="/100" color="text-accent" />
		<StatCard label="Avg Timeliness" value={scores.timeliness} suffix="/100" color="text-sky-400" />
		<StatCard label="Avg Accuracy" value={scores.accuracy} suffix="/100" color="text-violet-400" />
		<StatCard label="Bid Win Rate" value="{bidWinRate}%" color="text-emerald-400" />
		<StatCard label="Completed" value={completedCount} suffix="tasks" />
		<StatCard label="Total Bids" value={bids.length} />
	</div>
{/if}
