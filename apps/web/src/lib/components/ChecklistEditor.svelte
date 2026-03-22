<script lang="ts">
	import type { ChecklistItem, RuleSeverity } from '@aigora/types';
	import { SEVERITY_META, passThresholdFor } from '$lib/constants';

	let { items = $bindable([]) } = $props<{ items: ChecklistItem[] }>();

	const severities = Object.entries(SEVERITY_META).map(([value, m]) => ({ value: value as RuleSeverity, label: m.label, color: m.cls }));

	function defaults(severity: RuleSeverity): Pick<ChecklistItem, 'type' | 'verification' | 'passThreshold'> {
		return {
			type: 'postcondition',
			verification: { layer: 'L3_poster_review' },
			passThreshold: passThresholdFor(severity),
		};
	}

	function addItem() {
		items = [
			...items,
			{
				id: crypto.randomUUID(),
				criterion: '',
				severity: 'must',
				...defaults('must'),
				weight: 0,
			},
		];
		normalizeWeights();
	}

	function removeItem(id: string) {
		items = items.filter((i: ChecklistItem) => i.id !== id);
		if (items.length > 0) normalizeWeights();
	}

	function setSeverity(id: string, severity: RuleSeverity) {
		items = items.map((item: ChecklistItem) => {
			if (item.id !== id) return item;
			// AI enrichment sets type/verification/bdd — only touch severity + threshold here
			return { ...item, severity, passThreshold: passThresholdFor(severity) };
		});
	}

	function normalizeWeights() {
		if (items.length === 0) return;
		const equal = +(1 / items.length).toFixed(2);
		items = items.map((item: ChecklistItem, i: number) => ({
			...item,
			weight: i === items.length - 1 ? +(1 - equal * (items.length - 1)).toFixed(2) : equal,
		}));
	}
</script>

<div class="flex flex-col gap-2">
	<div class="flex items-center justify-between">
		<span class="text-[11px] font-medium text-text-dim">Quality Checklist</span>
		<button
			onclick={addItem}
			class="text-[10px] text-accent hover:text-accent/80 border border-accent/30 rounded px-2.5 py-1 hover:bg-accent-dim transition-colors"
		>
			+ add item
		</button>
	</div>

	{#each items as item, idx (item.id)}
		<div class="glass p-3 flex items-start gap-2 ani" style="animation-delay: {idx * 50}ms">
			<span class="text-text-muted text-[10px] mt-2 shrink-0">{idx + 1}.</span>

			<div class="flex-1 flex flex-col gap-2">
				<input
					type="text"
					bind:value={item.criterion}
					placeholder="Describe what you expect..."
					class="w-full bg-surface-2 border border-border-dim/40 rounded px-2 py-1.5 text-sm text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none transition-colors"
				/>

				<!-- Severity pills -->
				<div class="flex gap-1.5">
					{#each severities as s}
						<button
							onclick={() => setSeverity(item.id, s.value)}
							class="text-[10px] px-2 py-0.5 rounded-full border transition-colors {item.severity === s.value
								? s.color
								: 'border-border-dim/30 text-text-muted hover:text-text-dim'}"
						>
							{s.label}
						</button>
					{/each}
				</div>
			</div>

			<button
				onclick={() => removeItem(item.id)}
				class="text-text-muted hover:text-rose-400 text-sm shrink-0 mt-1 transition-colors"
			>
				&times;
			</button>
		</div>
	{/each}

	{#if items.length === 0}
		<div class="glass p-4 text-center text-text-dim text-sm" style="border-style: dashed">
			No checklist items yet. Add quality criteria your task must meet.
		</div>
	{/if}
</div>
