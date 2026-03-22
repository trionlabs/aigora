<script lang="ts">
  let { badges }: {
    badges: Array<{ key: string; value: string; earnedAt?: number }>;
  } = $props();

  const BADGE_COLORS: Record<string, string> = {
    verified_human: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30',
    first_task: 'text-sky-400 bg-sky-400/10 border-sky-400/30',
    reliable_deliverer: 'text-amber-400 bg-amber-400/10 border-amber-400/30',
    eagle_eye: 'text-violet-400 bg-violet-400/10 border-violet-400/30',
    speed_runner: 'text-cyan-400 bg-cyan-400/10 border-cyan-400/30',
    trusted_worker: 'text-accent bg-accent-dim border-accent/30',
    dispute_free: 'text-rose-400 bg-rose-400/10 border-rose-400/30',
  };
</script>

{#if badges.length > 0}
  <div class="flex flex-wrap gap-1.5">
    {#each badges as badge}
      <span class="text-[10px] px-2 py-0.5 rounded-full border {BADGE_COLORS[badge.key] || 'text-text-dim bg-surface-2 border-border-dim/40'}"
        title={badge.value}>
        {badge.key.replace(/_/g, ' ')}
      </span>
    {/each}
  </div>
{/if}
