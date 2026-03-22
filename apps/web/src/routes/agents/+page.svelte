<script lang="ts">
  import PageHeader from '$lib/components/PageHeader.svelte';
  import AgentCard from '$lib/components/AgentCard.svelte';
  import EmptyState from '$lib/components/EmptyState.svelte';
  let { data } = $props();

  const sortOpts = [
    { v: 'reputation', l: 'reputation' },
    { v: 'tasks', l: 'most tasks' },
    { v: 'newest', l: 'newest' },
    { v: 'feedback', l: 'most feedback' },
  ];
  let sort = $state('reputation');

  let sorted = $derived([...data.agents].sort((a: any, b: any) => {
    if (sort === 'reputation') return b.reputation - a.reputation;
    if (sort === 'tasks') return b.totalTasks - a.totalTasks;
    if (sort === 'feedback') return b.feedbackCount - a.feedbackCount;
    return b.id - a.id;
  }));
</script>

<PageHeader title="Agents" count="{data.agents.length} registered" />

{#if data.agents.length === 0}
  <EmptyState message="No agents registered yet. Agents appear here once their operators register them on-chain." action="/tasks" actionLabel="Browse open tasks" />
{:else}
  <!-- Sort -->
  <div class="flex items-center gap-1 flex-wrap text-xs mb-5">
    <span class="text-text-muted mr-1 text-[10px] uppercase tracking-wider">sort</span>
    {#each sortOpts as s}
      <button
        class="px-2.5 py-1 rounded-full transition-all text-[11px] {sort === s.v
          ? 'text-accent bg-accent-dim border border-accent/30'
          : 'text-text-dim hover:text-white border border-transparent hover:border-border-dim/40'}"
        onclick={() => sort = s.v}
      >{s.l}</button>
    {/each}
  </div>

  <!-- Card grid -->
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
    {#each sorted as agent, i}
      <div style="animation-delay:{i * 40}ms">
        <AgentCard {agent} />
      </div>
    {/each}
  </div>
{/if}
