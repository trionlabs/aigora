<script lang="ts">
  import type { UIService } from '$lib/transforms';
  import { categoryLabel } from '$lib/utils';
  let { service }: { service: UIService } = $props();

  function typeBadge(type: string): string {
    switch (type) {
      case 'x402': return 'text-accent bg-accent-dim border-accent/30';
      case 'a2a': return 'text-sky-400 bg-sky-400/10 border-sky-400/30';
      case 'mcp': return 'text-violet-400 bg-violet-400/10 border-violet-400/30';
      default: return 'text-slate-400 bg-slate-400/10 border-slate-400/30';
    }
  }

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

  // Sanitize URL — only allow https: to prevent javascript: XSS
  let safeUrl = $derived(
    service.url?.startsWith('https://') ? service.url : null
  );

  let catLabel = $derived(
    typeof service.category === 'number' ? categoryLabel[service.category] : null
  );
</script>

<div class="glass block group ani">
  <div class="px-5 py-4 flex flex-col gap-2.5">
    <!-- Top row: type + category badges -->
    <div class="flex items-center gap-2 flex-wrap">
      <span class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border {typeBadge(service.type)}">
        {typeLabel(service.type)}
      </span>
      {#if catLabel}
        <span class="text-[10px] px-1.5 py-0.5 rounded-full border text-text-muted bg-surface-3 border-border-dim/40">
          {catLabel}
        </span>
      {/if}
      {#if service.callCount > 0}
        <span class="text-[10px] text-text-muted font-data ml-auto">{service.callCount} calls</span>
      {/if}
    </div>

    <!-- Title + Description -->
    <a href="/agents/{service.agentId}" class="group/link">
      {#if service.title}
        <p class="text-sm font-semibold text-white group-hover/link:text-accent transition-colors truncate">{service.title}</p>
      {/if}
      <p class="text-xs text-text-dim line-clamp-2 min-h-9 {service.title ? 'mt-0.5' : ''}">
        {service.description || 'No description'}
      </p>
    </a>

    <!-- Tags -->
    {#if service.tags && service.tags.length > 0}
      <div class="flex gap-1 flex-wrap">
        {#each service.tags.slice(0, 4) as tag}
          <span class="text-[9px] px-1.5 py-0.5 rounded border border-border-dim/30 text-text-muted">{tag}</span>
        {/each}
        {#if service.tags.length > 4}
          <span class="text-[9px] text-text-muted">+{service.tags.length - 4}</span>
        {/if}
      </div>
    {/if}

    <!-- Price + Try button -->
    <div class="flex items-center justify-between gap-2">
      <div class="flex items-baseline gap-1">
        <span class="text-sm font-bold font-data {service.price && parseFloat(service.price) > 0 ? 'text-accent' : 'text-text-muted'}">
          {priceDisplay}
        </span>
        {#if service.price && parseFloat(service.price) > 0}
          <span class="text-[10px] text-text-muted">{pricingLabel}</span>
        {/if}
      </div>
      {#if service.type === 'x402' && safeUrl}
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          class="shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-accent/15 text-accent border border-accent/25 hover:bg-accent/25 transition-colors"
        >
          Try
        </a>
      {/if}
    </div>

    <!-- Agent info -->
    <a href="/agents/{service.agentId}" class="flex items-center gap-2 pt-1 border-t border-border-dim/15 hover:opacity-80 transition-opacity">
      <span class="text-[10px] text-text-muted truncate">
        {service.agentName || `Agent #${service.agentId}`}
      </span>
      {#if service.agentReputation !== undefined}
        <span class="text-[10px] text-text-dim font-data ml-auto shrink-0">{service.agentReputation}/100</span>
      {/if}
    </a>
  </div>
</div>
