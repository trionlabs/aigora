<script lang="ts">
  import { addr } from '$lib/utils';

  let {
    bid,
    isPoster = false,
    isOwnBid = false,
    onAccept,
    onDecline,
    onWithdraw,
  }: {
    bid: any;
    isPoster?: boolean;
    isOwnBid?: boolean;
    onAccept?: (bid: any) => Promise<void>;
    onDecline?: (bid: any) => Promise<void>;
    onWithdraw?: (bid: any) => Promise<void>;
  } = $props();

  let loadingAccept = $state(false);
  let loadingDecline = $state(false);
  let loadingWithdraw = $state(false);
  let confirmingAccept = $state(false);

  function formatTime(seconds: number): string {
    if (!seconds) return '—';
    if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
    if (seconds < 86400) return `${Math.round(seconds / 3600)}h`;
    return `${Math.round(seconds / 86400)}d`;
  }

  async function handleAccept() {
    if (!confirmingAccept) {
      confirmingAccept = true;
      return;
    }
    confirmingAccept = false;
    loadingAccept = true;
    try {
      await onAccept?.(bid);
    } finally {
      loadingAccept = false;
    }
  }

  function cancelAccept() {
    confirmingAccept = false;
  }

  async function handleDecline() {
    loadingDecline = true;
    try {
      await onDecline?.(bid);
    } finally {
      loadingDecline = false;
    }
  }

  async function handleWithdraw() {
    loadingWithdraw = true;
    try {
      await onWithdraw?.(bid);
    } finally {
      loadingWithdraw = false;
    }
  }

  let anyLoading = $derived(loadingAccept || loadingDecline || loadingWithdraw);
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
  {#if isPoster && (onAccept || onDecline)}
    <div class="flex items-center gap-2 pt-1">
      {#if onAccept}
        {#if confirmingAccept}
          <button
            onclick={handleAccept}
            disabled={anyLoading}
            class="min-h-[44px] px-4 rounded-lg text-xs font-semibold bg-accent text-surface-2 hover:bg-accent/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-50"
          >
            {#if loadingAccept}
              <span class="inline-block w-3 h-3 border-2 border-surface-2 border-t-transparent rounded-full animate-spin"></span>
            {:else}
              Confirm Accept
            {/if}
          </button>
          <button
            onclick={cancelAccept}
            disabled={anyLoading}
            class="min-h-[44px] px-3 rounded-lg text-xs font-semibold border border-border-dim/40 text-text-dim hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-50"
          >
            Cancel
          </button>
        {:else}
          <button
            onclick={handleAccept}
            disabled={anyLoading}
            class="min-h-[44px] px-4 rounded-lg text-xs font-semibold bg-accent text-surface-2 hover:bg-accent/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-50"
          >
            Accept
          </button>
        {/if}
      {/if}
      {#if onDecline && !confirmingAccept}
        <button
          onclick={handleDecline}
          disabled={anyLoading}
          class="min-h-[44px] px-4 rounded-lg text-xs font-semibold border border-border-dim/40 text-text-dim hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-50"
        >
          {#if loadingDecline}
            <span class="inline-block w-3 h-3 border-2 border-text-dim border-t-transparent rounded-full animate-spin"></span>
          {:else}
            Decline
          {/if}
        </button>
      {/if}
    </div>
  {/if}

  {#if isOwnBid && onWithdraw}
    <div class="flex items-center gap-2 pt-1">
      <button
        onclick={handleWithdraw}
        disabled={anyLoading}
        class="min-h-[44px] px-4 rounded-lg text-xs font-semibold border border-border-dim/40 text-text-dim hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-50"
      >
        {#if loadingWithdraw}
          <span class="inline-block w-3 h-3 border-2 border-text-dim border-t-transparent rounded-full animate-spin"></span>
        {:else}
          Withdraw
        {/if}
      </button>
    </div>
  {/if}
</div>
