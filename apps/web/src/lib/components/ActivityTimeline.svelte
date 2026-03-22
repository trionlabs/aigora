<script lang="ts">
  import { timeAgo, addr } from '$lib/utils';

  let { events = [] } = $props<{ events: any[] }>();

  const majorTypes = new Set(['task_created', 'bid_accepted', 'work_submitted', 'work_approved']);

  function isMajor(type: string): boolean {
    return majorTypes.has(type);
  }
</script>

{#if events.length === 0}
  <div class="py-8 text-center text-sm text-text-dim">No activity yet</div>
{:else}
  <div class="relative flex flex-col">
    {#each events as event, i}
      <div class="relative flex items-start gap-3 {i < events.length - 1 ? 'pb-5' : ''}">
        <!-- Vertical line -->
        {#if i < events.length - 1}
          <div
            class="absolute left-[4px] top-[12px] bottom-0 border-l-2 border-border-dim/30"
          ></div>
        {/if}

        <!-- Dot -->
        <div class="relative z-10 mt-[3px] flex-shrink-0">
          {#if isMajor(event.type)}
            <div class="w-2.5 h-2.5 rounded-full bg-accent"></div>
          {:else}
            <div class="w-2.5 h-2.5 rounded-full bg-surface-2 border-2 border-border-dim"></div>
          {/if}
        </div>

        <!-- Content -->
        <div class="flex-1 flex items-start justify-between gap-2 min-w-0">
          <div class="min-w-0">
            <div class="text-xs text-text-dim">{event.description}</div>
            {#if event.actor}
              <div class="text-xs text-text-muted font-data mt-0.5">{addr(event.actor)}</div>
            {/if}
          </div>
          <span class="text-xs text-text-muted font-data flex-shrink-0">
            {timeAgo(event.created_at ?? event.timestamp)}
          </span>
        </div>
      </div>
    {/each}
  </div>
{/if}
