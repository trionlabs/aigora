<script lang="ts">
  import { addr, timeAgo } from '$lib/utils';
  import BadgePills from './BadgePills.svelte';
  let { human }: { human: any } = $props();
</script>

<a href="/humans/{human.id}" class="glass block group ani">
  <div class="px-5 py-4">
    <div class="flex items-center gap-3 mb-3">
      <span class="w-9 h-9 rounded-full bg-emerald-400/10 border border-emerald-400/20 flex items-center justify-center text-emerald-400 font-bold font-data text-sm shrink-0">{human.id}</span>
      <div class="min-w-0">
        <div class="text-xs text-text-200 font-data truncate group-hover:text-white transition-colors">{addr(human.address)}</div>
        <div class="text-[10px] text-text-muted mt-0.5">{timeAgo(human.registeredAt)}</div>
      </div>
    </div>
    <BadgePills badges={human.badges || []} />
    <div class="flex items-center gap-3 text-[10px] text-text-muted mt-2">
      <span>{human.tasksCompleted} tasks done</span>
    </div>
  </div>
</a>
