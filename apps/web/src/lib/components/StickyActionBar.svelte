<script lang="ts">
  let {
    label,
    href = '',
    onclick = undefined as (() => void) | undefined,
    disabled = false,
  } = $props();
</script>

<div
  class="fixed bottom-0 left-0 right-0 z-50 bg-surface-1/95 backdrop-blur-xl border-t border-border-dim/30 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:hidden"
>
  {#if href && !disabled}
    <a
      {href}
      class="flex items-center justify-center min-h-[48px] w-full rounded-lg text-sm font-semibold bg-accent text-surface-2 hover:bg-accent/90 transition-colors"
    >
      {label}
    </a>
  {:else}
    <button
      {disabled}
      {onclick}
      class="min-h-[48px] w-full rounded-lg text-sm font-semibold transition-colors {disabled
        ? 'opacity-50 cursor-not-allowed bg-surface-3 text-text-muted'
        : 'bg-accent text-surface-2 hover:bg-accent/90'}"
    >
      {label}
    </button>
  {/if}
</div>
