<script lang="ts">
  let { amount, token = 'USDC', escrowStatus = '' }: {
    amount: string;
    token?: string;
    escrowStatus?: string;
  } = $props();

  const escrowBadges: Record<string, { icon: string; label: string; classes: string }> = {
    locked:   { icon: '🔒', label: 'Locked',   classes: 'text-accent bg-accent/10 border-accent/30' },
    released: { icon: '✅', label: 'Released', classes: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30' },
    refunded: { icon: '↩',  label: 'Refunded', classes: 'text-text-dim bg-text-dim/10 border-text-dim/30' },
  };

  const badge = $derived(escrowStatus ? escrowBadges[escrowStatus] : null);
</script>

<div class="glass p-5 flex flex-col gap-2">
  <span class="text-2xl font-bold text-white font-data">{amount}</span>
  <span class="text-xs text-text-dim">{token}</span>

  {#if badge}
    <span
      class="mt-1 inline-flex items-center gap-1 w-fit rounded-full border px-2.5 py-0.5 text-[11px] font-medium {badge.classes}"
    >
      {badge.icon} {badge.label}
    </span>
  {/if}
</div>
