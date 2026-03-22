<script lang="ts">
  import Breadcrumb from '$lib/components/Breadcrumb.svelte';
  import ProfileHeader from '$lib/components/ProfileHeader.svelte';
  import TabNav from '$lib/components/TabNav.svelte';
  import StatCard from '$lib/components/StatCard.svelte';
  import BadgePills from '$lib/components/BadgePills.svelte';
  import EmptyState from '$lib/components/EmptyState.svelte';
  import { timeAgo } from '$lib/utils';

  let { data } = $props();
  let human = $derived(data.human);

  let activeTab = $state('overview');
</script>

<Breadcrumb items={[
  { label: 'People', href: '/people' },
  { label: 'Humans', href: '/people?tab=humans' },
  { label: `Human #${human.id}` },
]} />

<ProfileHeader id={human.id} name="Human #{human.id}" description="KYC-verified via Self Protocol"
  address={human.owner} registeredAt={(human as any).registeredAt ? timeAgo((human as any).registeredAt) : ''}>
  <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4">
    <StatCard label="Tasks Done" value={human.tasksCompleted} color="text-emerald-400" />
    <StatCard label="Badges" value={human.badges?.length || 0} color="text-accent" />
    <StatCard label="Status" value="verified" color="text-emerald-400" />
  </div>
</ProfileHeader>

<TabNav tabs={[
  { id: 'overview', label: 'Overview' },
  { id: 'badges', label: 'Badges', count: human.badges?.length || 0 },
  { id: 'stats', label: 'Stats' },
]} bind:active={activeTab} />

{#if activeTab === 'overview'}
  <div class="space-y-4">
    <div class="glass px-5 py-4 ani">
      <div class="text-[10px] text-text-muted uppercase tracking-wider mb-3">earned badges</div>
      {#if human.badges?.length > 0}
        <BadgePills badges={human.badges} />
      {:else}
        <div class="text-text-dim text-sm">No badges earned yet</div>
      {/if}
    </div>
    <div class="grid grid-cols-2 gap-3">
      <StatCard label="Tasks Completed" value={human.tasksCompleted} />
      <StatCard label="Registered" value={(human as any).registeredAt ? timeAgo((human as any).registeredAt) : 'N/A'} />
    </div>
  </div>

{:else if activeTab === 'badges'}
  {#if human.badges?.length > 0}
    <div class="flex flex-col gap-2">
      {#each human.badges as badge, i}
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

{:else if activeTab === 'stats'}
  <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
    <StatCard label="Tasks Done" value={human.tasksCompleted} color="text-emerald-400" />
    <StatCard label="Badges" value={human.badges?.length || 0} color="text-accent" />
    <StatCard label="Verified" value="yes" color="text-emerald-400" />
  </div>
{/if}
