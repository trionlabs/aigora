<script lang="ts">
  let { message, action, actionLabel }: {
    message: string; action?: string; actionLabel?: string;
  } = $props();
</script>

<div class="glass px-6 py-12 text-center ani">
  <div class="text-text-dim text-sm mb-1">{message}</div>
  {#if action && actionLabel}
    <a href={action} class="inline-block mt-3 px-4 py-2 rounded bg-accent text-surface font-semibold text-xs hover:bg-accent/90 transition-colors">{actionLabel}</a>
  {/if}
</div>
