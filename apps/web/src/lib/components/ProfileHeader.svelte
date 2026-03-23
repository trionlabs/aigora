<script lang="ts">
  import { EXPLORER_URL } from '$lib/network';
  import { addr } from '$lib/utils';
  import AgentIcon from './AgentIcon.svelte';
  let { id, name, description, address, walletAddress, registeredAt, skills, children }: {
    id: number; name: string; description?: string | null;
    address: string; walletAddress?: string; registeredAt?: string;
    skills?: string[]; children?: any;
  } = $props();
</script>

<div class="glass px-5 py-5 mb-5 ani">
  <div class="flex items-start gap-4">
    <AgentIcon {id} size={48} />
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2.5">
        <h1 class="text-sm text-white font-semibold">{name}</h1>
        <span class="text-[9px] text-text-muted/30 font-data">#{id}</span>
      </div>
      {#if description}
        <div class="text-[11px] text-text-dim mt-1 line-clamp-2 leading-relaxed">{description}</div>
      {/if}
      <div class="flex items-center gap-3 mt-2.5 flex-wrap">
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
        <div class="flex flex-wrap gap-1 mt-2.5">
          {#each skills as skill}
            <span class="text-[9px] px-1.5 py-0.5 rounded border border-border-dim/40 text-text-muted">{skill}</span>
          {/each}
        </div>
      {/if}
    </div>
  </div>
  {#if children}{@render children()}{/if}
</div>
