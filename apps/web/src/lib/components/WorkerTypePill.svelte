<script lang="ts">
	let { type = 'open' } = $props<{ type: 'agent_only' | 'human_only' | 'open' }>();
	const cfg: Record<string, { label: string; cls: string }> = {
		agent_only: { label: 'AI', cls: 'text-cyan-400 border-cyan-400/30 bg-cyan-400/10' },
		human_only: { label: 'KYC', cls: 'text-violet-400 border-violet-400/30 bg-violet-400/10' },
		open: { label: 'Open', cls: 'text-text-muted border-border-dim/40 bg-surface-2' },
	};
	let c = $derived(cfg[type] ?? cfg.open);
</script>

<span class="text-[9px] px-1.5 py-0.5 rounded-full border font-medium {c.cls}">{c.label}</span>
