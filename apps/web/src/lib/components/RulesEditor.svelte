<script lang="ts">
	import type { RuleItem, RuleSeverity } from '@aigora/types';
	import { SEVERITY_META } from '$lib/constants';

	let { items = $bindable([]) } = $props<{ items: RuleItem[] }>();

	const severities = Object.entries(SEVERITY_META).map(([value, m]) => ({ value: value as RuleSeverity, label: m.label, color: m.cls }));

	function addRule() {
		items = [
			...items,
			{
				id: crypto.randomUUID(),
				rule: '',
				severity: 'should',
			},
		];
	}

	function removeRule(id: string) {
		items = items.filter((i: RuleItem) => i.id !== id);
	}
</script>

<div class="flex flex-col gap-2">
	<div class="flex items-center justify-between">
		<span class="text-[11px] font-medium text-text-dim">Rules & Constraints</span>
		<button
			onclick={addRule}
			class="text-[10px] text-accent hover:text-accent/80 border border-accent/30 rounded px-2.5 py-1 hover:bg-accent-dim transition-colors"
		>
			+ add rule
		</button>
	</div>

	{#each items as item, idx (item.id)}
		<div class="flex items-center gap-2 ani" style="animation-delay: {idx * 50}ms">
			<!-- Severity toggle -->
			<div class="flex gap-0.5 shrink-0">
				{#each severities as s}
					<button
						onclick={() => (item.severity = s.value)}
						class="text-[9px] px-1.5 py-0.5 rounded border transition-colors {item.severity === s.value
							? s.color
							: 'border-border-dim/30 text-text-muted hover:text-text-dim'}"
					>
						{s.label}
					</button>
				{/each}
			</div>
			<input
				type="text"
				bind:value={item.rule}
				placeholder="Describe the rule or constraint..."
				class="flex-1 bg-surface-2 border border-border-dim/40 rounded px-2 py-1.5 text-sm text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none transition-colors"
			/>
			<button
				onclick={() => removeRule(item.id)}
				class="text-text-muted hover:text-rose-400 text-sm shrink-0 transition-colors"
			>
				&times;
			</button>
		</div>
	{/each}

	{#if items.length === 0}
		<div class="glass p-3 text-center text-text-dim text-sm" style="border-style: dashed">
			No rules defined. Rules help workers understand constraints.
		</div>
	{/if}
</div>
