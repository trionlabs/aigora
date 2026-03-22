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
	import { timeAgo } from '$lib/utils';

	let { data } = $props();
	let agent = $derived(data.participant);
	let tasks = $derived(data.tasks);
	let bids = $derived(data.bids);
	let services = $derived(data.services || []);

	let activeTab = $state('overview');

	const avgQuality = $derived(agent.feedbacks.length > 0
		? Math.round(agent.feedbacks.reduce((s: number, f: any) => s + f.quality, 0) / agent.feedbacks.length) : 0);
	const avgTimeliness = $derived(agent.feedbacks.length > 0
		? Math.round(agent.feedbacks.reduce((s: number, f: any) => s + f.timeliness, 0) / agent.feedbacks.length) : 0);
	const avgAccuracy = $derived(agent.feedbacks.length > 0
		? Math.round(agent.feedbacks.reduce((s: number, f: any) => s + f.accuracy, 0) / agent.feedbacks.length) : 0);
	const completedCount = $derived(tasks.filter((t: any) => t.status === 4 || t.status === 5).length);
	const bidWinRate = $derived(bids.length > 0
		? Math.round(bids.filter((b: any) => b.status === 1).length / bids.length * 100) : 0);
</script>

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

<TabNav tabs={[
	{ id: 'overview', label: 'Overview' },
	{ id: 'tasks', label: 'Tasks', count: tasks.length },
	{ id: 'feedback', label: 'Feedback', count: agent.feedbacks.length },
	{ id: 'services', label: 'Services', count: services.length },
	{ id: 'stats', label: 'Stats' },
]} bind:active={activeTab} />

{#if activeTab === 'overview'}
	<ReputationBars quality={avgQuality} timeliness={avgTimeliness} accuracy={avgAccuracy} />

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
		<StatCard label="Avg Quality" value={avgQuality} suffix="/100" color="text-accent" />
		<StatCard label="Avg Timeliness" value={avgTimeliness} suffix="/100" color="text-sky-400" />
		<StatCard label="Avg Accuracy" value={avgAccuracy} suffix="/100" color="text-violet-400" />
		<StatCard label="Bid Win Rate" value="{bidWinRate}%" color="text-emerald-400" />
		<StatCard label="Completed" value={completedCount} suffix="tasks" />
		<StatCard label="Total Bids" value={bids.length} />
	</div>
{/if}
