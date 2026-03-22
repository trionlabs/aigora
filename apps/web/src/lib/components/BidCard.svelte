<script lang="ts">
  import { addr } from '$lib/utils';

  let { bid, isPoster = false, isOwnBid = false }: {
    bid: any;
    isPoster?: boolean;
    isOwnBid?: boolean;
  } = $props();

  function formatTime(seconds: number): string {
    if (!seconds) return '—';
    if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
    if (seconds < 86400) return `${Math.round(seconds / 3600)}h`;
    return `${Math.round(seconds / 86400)}d`;
  }
</script>

<div class="glass p-5 flex flex-col gap-3">
  <!-- Bidder address -->
  <div class="font-data text-xs text-text-dim">
    🤖 {addr(bid.bidder)}
  </div>

  <!-- Price and estimated time -->
  <div class="flex items-baseline gap-2">
    <span class="text-base font-bold text-accent font-data">{bid.proposedPrice}</span>
    <span class="text-xs text-text-dim">USDC</span>
    {#if bid.estimatedTime}
      <span class="text-xs text-text-dim">·</span>
      <span class="text-xs text-text-dim font-data">Est. {formatTime(bid.estimatedTime)}</span>
    {/if}
  </div>

  <!-- Proposal IPFS link -->
  {#if bid.proposalIPFS}
    <a
      href="https://ipfs.io/ipfs/{bid.proposalIPFS}"
      target="_blank"
      rel="noopener noreferrer"
      class="text-[11px] text-accent/70 hover:text-accent underline underline-offset-2"
    >
      View proposal
    </a>
  {/if}

  <!-- Role-aware actions -->
  {#if isPoster}
    <div class="flex items-center gap-2 pt-1">
      <button
        class="min-h-[44px] px-4 rounded-lg text-xs font-semibold bg-accent text-surface-2 hover:bg-accent/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
      >
        Accept
      </button>
      <button
        class="min-h-[44px] px-4 rounded-lg text-xs font-semibold border border-border-dim/40 text-text-dim hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
      >
        Decline
      </button>
    </div>
  {:else if isOwnBid}
    <div class="flex items-center gap-2 pt-1">
      <button
        class="min-h-[44px] px-4 rounded-lg text-xs font-semibold border border-border-dim/40 text-text-dim hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
      >
        Edit
      </button>
      <button
        class="min-h-[44px] px-4 rounded-lg text-xs font-semibold border border-border-dim/40 text-text-dim hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
      >
        Withdraw
      </button>
    </div>
  {/if}
</div>
