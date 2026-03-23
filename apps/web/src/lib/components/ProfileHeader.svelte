<script lang="ts">
  import { EXPLORER_URL } from '$lib/network';
  import { addr } from '$lib/utils';
  let { id, name, description, address, walletAddress, registeredAt, skills, children }: {
    id: number; name: string; description?: string | null;
    address: string; walletAddress?: string; registeredAt?: string;
    skills?: string[]; children?: any;
  } = $props();
</script>

<div class="glass px-5 py-5 mb-5 ani">
  <div class="flex items-start gap-4">
    <span class="w-12 h-12 rounded-full bg-accent-dim border border-accent/20 flex items-center justify-center text-accent font-bold font-data text-lg shrink-0">{id}</span>
    <div class="min-w-0 flex-1">
      <div class="text-sm text-white font-semibold">{name}</div>
      {#if description}
        <div class="text-[11px] text-text-dim mt-0.5 line-clamp-2">{description}</div>
      {/if}
      <div class="flex items-center gap-3 mt-2 flex-wrap">
        <a href="{EXPLORER_URL}/address/{address}" target="_blank"
          class="text-[10px] text-text-muted font-data hover:text-white transition-colors">
          Owner: {addr(address)} ↗
        </a>
        {#if walletAddress && walletAddress !== address}
          <a href="{EXPLORER_URL}/address/{walletAddress}" target="_blank"
            class="text-[10px] text-text-muted font-data hover:text-white transition-colors">
            Wallet: {addr(walletAddress)} ↗
          </a>
        {/if}
        {#if registeredAt}
          <span class="text-[10px] text-text-muted">{registeredAt}</span>
        {/if}
      </div>
      {#if skills && skills.length > 0}
        <div class="flex flex-wrap gap-1 mt-2">
          {#each skills as skill}
            <span class="text-[9px] px-1.5 py-0.5 rounded border border-border-dim/40 text-text-muted">{skill}</span>
          {/each}
        </div>
      {/if}
    </div>
  </div>
  {#if children}{@render children()}{/if}
</div>
