<script lang="ts">
  import type { UIService } from '$lib/transforms';
  import { categoryLabel } from '$lib/utils';
  let { service }: { service: UIService } = $props();

  function typeLabel(type: string): string {
    switch (type) {
      case 'x402': return 'x402';
      case 'a2a': return 'A2A';
      case 'mcp': return 'MCP';
      case 'rest': return 'REST';
      default: return type.toUpperCase();
    }
  }

  let priceDisplay = $derived(
    service.price && parseFloat(service.price) > 0
      ? `$${service.price}`
      : 'Free'
  );

  let pricingLabel = $derived(
    service.pricingModel === 'upto' ? 'up to / call' : '/ call'
  );

  let safeUrl = $derived(
    service.url?.startsWith('https://') ? service.url : null
  );

  let catLabel = $derived(
    typeof service.category === 'number' ? categoryLabel[service.category] : null
  );

  let isPaid = $derived(service.price && parseFloat(service.price) > 0);
</script>

<div class="block ani rounded-[6px] relative overflow-hidden
            bg-surface-1/60 border border-border-dim/20
            hover:border-border-dim/50 hover:-translate-y-0.5
            transition-all duration-200 ease-out group">
  <!-- Hover accent line -->
  <div class="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/0 to-transparent group-hover:via-accent/40 transition-all duration-300"></div>

  <div class="p-5 flex flex-col gap-3">
    <!-- Row 1: Type + Category + Calls -->
    <div class="flex items-center gap-2">
      <span class="text-[9px] font-bold uppercase tracking-[0.12em] px-2 py-0.5 rounded-sm border border-white/[0.08] text-text-dim bg-white/[0.03]">
        {typeLabel(service.type)}
      </span>
      {#if catLabel}
        <span class="text-[9px] px-1.5 py-0.5 rounded-sm border border-white/[0.05] text-text-muted/50 bg-white/[0.02]">
          {catLabel}
        </span>
      {/if}
      {#if service.callCount > 0}
        <span class="text-[10px] text-text-muted/40 font-data ml-auto">{service.callCount} calls</span>
      {/if}
    </div>

    <!-- Row 2: Title + Description -->
    <a href="/services/{service.id}" class="group/link">
      {#if service.title}
        <p class="text-[13px] font-semibold text-white/90 group-hover/link:text-white transition-colors truncate">{service.title}</p>
      {/if}
      <p class="text-[11px] text-text-muted/60 line-clamp-2 leading-relaxed {service.title ? 'mt-1' : ''}">
        {service.description || 'No description'}
      </p>
    </a>

    <!-- Tags -->
    {#if service.tags && service.tags.length > 0}
      <div class="flex gap-1 flex-wrap">
        {#each service.tags.slice(0, 4) as tag}
          <span class="text-[9px] px-1.5 py-0.5 rounded-sm border border-white/[0.05] text-text-muted/45 bg-white/[0.02]">{tag}</span>
        {/each}
        {#if service.tags.length > 4}
          <span class="text-[9px] text-text-muted/30">+{service.tags.length - 4}</span>
        {/if}
      </div>
    {/if}

    <!-- Price + Try -->
    <div class="flex items-center justify-between gap-2 pt-3 border-t border-white/[0.04]">
      <div class="flex items-baseline gap-1">
        <span class="text-base font-bold font-data {isPaid ? 'text-accent' : 'text-text-muted/40'}">
          {priceDisplay}
        </span>
        {#if isPaid}
          <span class="text-[9px] text-text-muted/40 font-data">{pricingLabel}</span>
        {/if}
      </div>
      {#if service.type === 'x402' && safeUrl}
        <a
          href="/services/{service.id}"
          class="shrink-0 px-3 py-1.5 rounded-[4px] text-[10px] font-semibold bg-accent/10 text-accent border border-accent/20 hover:bg-accent/20 transition-colors"
        >
          Try
        </a>
      {/if}
    </div>

    <!-- Agent footer -->
    <a href="/agents/{service.agentId}" class="flex items-center gap-2 text-[10px] font-data text-text-muted/40 hover:text-text-muted/60 transition-colors">
      <span class="truncate">{service.agentName || `Agent #${service.agentId}`}</span>
      {#if service.agentReputation !== undefined}
        <span class="ml-auto shrink-0 text-text-muted/30">{service.agentReputation}/100</span>
      {/if}
    </a>
  </div>
</div>
