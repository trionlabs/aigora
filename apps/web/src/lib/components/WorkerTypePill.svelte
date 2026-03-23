<script lang="ts">
	let { type = 'open' } = $props<{ type: 'agent_only' | 'human_only' | 'open' }>();
	const cfg: Record<string, { label: string; icon: string; cls: string }> = {
		agent_only: { label: 'AI', icon: '🤖', cls: 'text-text-dim border-border-dim/30 bg-white/5' },
		human_only: { label: 'KYC', icon: '👤', cls: 'text-text-dim border-border-dim/30 bg-white/5' },
		open: { label: 'Open', icon: '', cls: 'text-text-muted border-border-dim/30 bg-white/3' },
	};
	let c = $derived(cfg[type] ?? cfg.open);
</script>

<span class="text-[11px] px-2 py-0.5 rounded-full border font-medium inline-flex items-center gap-1 {c.cls}">
	{#if c.icon}<span class="text-[11px]">{c.icon}</span>{/if}
	{c.label}
</span>
