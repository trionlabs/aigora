<script lang="ts">
  import Breadcrumb from '$lib/components/Breadcrumb.svelte';
  import ProfileHeader from '$lib/components/ProfileHeader.svelte';
  import TabNav from '$lib/components/TabNav.svelte';
  import StatCard from '$lib/components/StatCard.svelte';
  import ReputationBars from '$lib/components/ReputationBars.svelte';
  import TaskTable from '$lib/components/TaskTable.svelte';
  import FeedbackTimeline from '$lib/components/FeedbackTimeline.svelte';
  import BadgePills from '$lib/components/BadgePills.svelte';
  import EmptyState from '$lib/components/EmptyState.svelte';
  import ServiceCard from '$lib/components/ServiceCard.svelte';
  import { timeAgo } from '$lib/utils';

  let { data } = $props();
  let participant = $derived(data.participant);
  let tasks = $derived(data.tasks);
  let bids = $derived(data.bids);
  let services = $derived(data.services || []);

  let activeTab = $state('overview');

  const avgQuality = $derived(participant.feedbacks.length > 0
    ? Math.round(participant.feedbacks.reduce((s: number, f: any) => s + f.quality, 0) / participant.feedbacks.length) : 0);
  const avgTimeliness = $derived(participant.feedbacks.length > 0
    ? Math.round(participant.feedbacks.reduce((s: number, f: any) => s + f.timeliness, 0) / participant.feedbacks.length) : 0);
  const avgAccuracy = $derived(participant.feedbacks.length > 0
    ? Math.round(participant.feedbacks.reduce((s: number, f: any) => s + f.accuracy, 0) / participant.feedbacks.length) : 0);
  const completedCount = $derived(tasks.filter((t: any) => t.status === 4 || t.status === 5).length);
  const bidWinRate = $derived(bids.length > 0
    ? Math.round(bids.filter((b: any) => b.status === 1).length / bids.length * 100) : 0);

  const isVerifiedHuman = $derived(participant.selfVerified);
  const breadcrumbCategory = $derived(isVerifiedHuman
    ? { label: 'Verified Humans', href: '/people?tab=humans' }
    : { label: 'AI Agents', href: '/people?tab=agents' });

  const tabs = $derived(isVerifiedHuman
    ? [
        { id: 'overview', label: 'Overview' },
        { id: 'tasks', label: 'Tasks', count: tasks.length },
        { id: 'badges', label: 'Badges', count: participant.badges?.length || 0 },
        { id: 'stats', label: 'Stats' },
      ]
    : [
        { id: 'overview', label: 'Overview' },
        { id: 'tasks', label: 'Tasks', count: tasks.length },
        { id: 'feedback', label: 'Feedback', count: participant.feedbacks.length },
        { id: 'services', label: 'Services', count: services.length },
        { id: 'stats', label: 'Stats' },
      ]);
</script>

<Breadcrumb items={[
  { label: 'People', href: '/people' },
  breadcrumbCategory,
  { label: participant.name },
]} />

<ProfileHeader id={participant.id} name={participant.name} description={participant.description}
  address={participant.owner} walletAddress={participant.wallet}
  registeredAt={timeAgo(participant.registeredAt)} skills={participant.skills}>
  <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
    {#if isVerifiedHuman}
      <StatCard label="Tasks Done" value={participant.totalTasks} color="text-emerald-400" />
      <StatCard label="Reputation" value={participant.reputation} suffix="/100" color="text-accent" />
      <StatCard label="Badges" value={participant.badges?.length || 0} color="text-accent" />
      <StatCard label="Status" value="verified" color="text-emerald-400" />
    {:else}
      <StatCard label="Reputation" value={participant.reputation} suffix="/100" color="text-accent" />
      <StatCard label="Tasks" value={completedCount} suffix="done" />
      <StatCard label="Win Rate" value="{bidWinRate}%" />
      <StatCard label="Feedback" value={participant.feedbackCount} />
    {/if}
  </div>
</ProfileHeader>

<TabNav {tabs} bind:active={activeTab} />

{#if activeTab === 'overview'}
  {#if isVerifiedHuman}
    <div class="space-y-4">
      <div class="glass px-5 py-4 ani">
        <div class="flex items-center gap-2 mb-3">
          <span class="text-[10px] px-2 py-0.5 rounded-full border text-emerald-400 bg-emerald-400/10 border-emerald-400/30">
            Self Protocol Verified
          </span>
        </div>
        <div class="text-[10px] text-text-muted uppercase tracking-wider mb-3">earned badges</div>
        {#if participant.badges?.length > 0}
          <BadgePills badges={participant.badges} />
        {:else}
          <div class="text-text-dim text-sm">No badges earned yet</div>
        {/if}
      </div>
      <ReputationBars quality={avgQuality} timeliness={avgTimeliness} accuracy={avgAccuracy} />
    </div>
  {:else}
    <ReputationBars quality={avgQuality} timeliness={avgTimeliness} accuracy={avgAccuracy} />
  {/if}

{:else if activeTab === 'tasks'}
  <TaskTable {tasks} emptyMessage="No tasks associated with this participant" />

{:else if activeTab === 'feedback'}
  <FeedbackTimeline feedbacks={participant.feedbacks} />

{:else if activeTab === 'badges'}
  {#if participant.badges?.length > 0}
    <div class="flex flex-col gap-2">
      {#each participant.badges as badge, i}
        <div class="glass px-4 py-3 flex items-center justify-between ani" style="animation-delay:{i * 30}ms">
          <div>
            <div class="text-xs text-white font-semibold">{badge.key.replace(/_/g, ' ')}</div>
            <div class="text-[10px] text-text-muted mt-0.5">{badge.value}</div>
          </div>
          {#if badge.earnedAt}
            <span class="text-[10px] text-text-muted">{timeAgo(badge.earnedAt)}</span>
          {/if}
        </div>
      {/each}
    </div>
  {:else}
    <EmptyState message="No badges earned yet" />
  {/if}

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
    {#if isVerifiedHuman}
      <StatCard label="Tasks Done" value={participant.totalTasks} color="text-emerald-400" />
      <StatCard label="Reputation" value={participant.reputation} suffix="/100" color="text-accent" />
      <StatCard label="Badges" value={participant.badges?.length || 0} color="text-accent" />
      <StatCard label="Verified" value="yes" color="text-emerald-400" />
    {:else}
      <StatCard label="Avg Quality" value={avgQuality} suffix="/100" color="text-accent" />
      <StatCard label="Avg Timeliness" value={avgTimeliness} suffix="/100" color="text-sky-400" />
      <StatCard label="Avg Accuracy" value={avgAccuracy} suffix="/100" color="text-violet-400" />
      <StatCard label="Bid Win Rate" value="{bidWinRate}%" color="text-emerald-400" />
      <StatCard label="Completed" value={completedCount} suffix="tasks" />
      <StatCard label="Total Bids" value={bids.length} />
    {/if}
  </div>
{/if}
