<script lang="ts">
	import type { RuleItem, RuleSeverity } from '@aigora/types';

	let { items = $bindable([]) } = $props<{ items: RuleItem[] }>();

	const severities: Array<{ value: RuleSeverity; label: string; color: string }> = [
		{ value: 'must', label: 'must', color: 'text-red-400 border-red-400/50 bg-red-400/10' },
		{ value: 'should', label: 'should', color: 'text-yellow-400 border-yellow-400/50 bg-yellow-400/10' },
		{ value: 'nice-to-have', label: 'nice', color: 'text-green-400 border-green-400/50 bg-green-400/10' },
	];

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

	function severityClass(s: RuleSeverity): string {
		return severities.find((sv) => sv.value === s)?.color ?? '';
	}
</script>

<div class="flex flex-col gap-2">
	<div class="flex items-center justify-between">
		<span class="text-[10px] uppercase tracking-wider text-text-dim">Rules & Constraints</span>
		<button
			onclick={addRule}
			class="text-[10px] text-accent hover:text-accent/80 border border-accent/30 px-2 py-0.5 hover:bg-accent/10 transition-colors"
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
						class="text-[9px] px-1 py-0.5 border transition-colors {item.severity === s.value
							? s.color
							: 'border-border text-text-dim hover:text-text'}"
					>
						{s.label}
					</button>
				{/each}
			</div>
			<input
				type="text"
				bind:value={item.rule}
				placeholder="Describe the rule or constraint..."
				class="flex-1 bg-surface-1 border border-border px-2 py-1.5 text-sm text-text placeholder:text-text-dim/50 focus:border-accent/50 focus:outline-none"
			/>
			<button
				onclick={() => removeRule(item.id)}
				class="text-text-dim hover:text-red-400 text-sm shrink-0 transition-colors"
			>
				x
			</button>
		</div>
	{/each}

	{#if items.length === 0}
		<div class="border border-dashed border-border p-3 text-center text-text-dim text-sm">
			No rules defined. Rules help workers understand constraints.
		</div>
	{/if}
</div>
