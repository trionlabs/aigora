<script lang="ts">
  import PageHeader from '$lib/components/PageHeader.svelte';
  import HumanCard from '$lib/components/HumanCard.svelte';
  import EmptyState from '$lib/components/EmptyState.svelte';
  let { data } = $props();

  const sortOpts = [
    { v: 'tasks', l: 'most tasks' },
    { v: 'newest', l: 'newest' },
    { v: 'badges', l: 'most badges' },
  ];
  let sort = $state('tasks');

  let sorted = $derived([...data.humans].sort((a: any, b: any) => {
    if (sort === 'tasks') return b.tasksCompleted - a.tasksCompleted;
    if (sort === 'badges') return (b.badges?.length || 0) - (a.badges?.length || 0);
    return b.id - a.id;
  }));
</script>

<PageHeader title="Humans" count="{data.humans.length} verified" />

{#if data.humans.length === 0}
  <EmptyState message="No verified humans yet" actionLabel="Get verified via Self Protocol" action="/kyc" />
{:else}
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

  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
    {#each sorted as human, i}
      <div style="animation-delay:{i * 40}ms">
        <HumanCard {human} />
      </div>
    {/each}
  </div>
{/if}
