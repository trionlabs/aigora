<script lang="ts">
  import { addr, timeAgo } from '$lib/utils';
  import BadgePills from './BadgePills.svelte';
  let { participant }: { participant: any } = $props();
</script>

<a href="/humans/{participant.id}" class="glass block group ani">
  <div class="px-5 py-4">
    <div class="flex items-center gap-3 mb-3">
      <span class="w-9 h-9 rounded-full flex items-center justify-center font-bold font-data text-sm shrink-0
        bg-emerald-400/10 border border-emerald-400/20 text-emerald-400">{participant.id}</span>
      <div class="min-w-0">
        <div class="flex items-center gap-1.5">
          <div class="text-xs text-text-200 font-semibold truncate group-hover:text-white transition-colors">{participant.name}</div>
          <span class="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-400/10 border border-emerald-400/20 text-emerald-400 shrink-0">verified</span>
        </div>
        <div class="text-[10px] text-text-muted font-data mt-0.5">{addr(participant.owner)}</div>
      </div>
    </div>

    <div class="flex items-center gap-3 text-[10px] text-text-muted flex-wrap">
      <span>{participant.totalTasks ?? 0} tasks</span>
      <span>rep {participant.reputation ?? 0}/100</span>
      <span>{timeAgo(participant.registeredAt)}</span>
    </div>

    {#if participant.badges?.length > 0}
      <div class="mt-2">
        <BadgePills badges={participant.badges} />
      </div>
    {/if}
  </div>
</a>
