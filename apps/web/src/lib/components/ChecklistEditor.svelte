<script lang="ts">
	import type { ChecklistItem, VerificationLayer, ChecklistType } from '@aigora/types';

	let { items = $bindable([]) } = $props<{ items: ChecklistItem[] }>();

	const layers: Array<{ value: VerificationLayer; label: string }> = [
		{ value: 'L1_deterministic', label: 'L1 auto' },
		{ value: 'L2_ai_review', label: 'L2 AI' },
		{ value: 'L3_poster_review', label: 'L3 manual' },
	];

	const types: Array<{ value: ChecklistType; label: string }> = [
		{ value: 'postcondition', label: 'post' },
		{ value: 'precondition', label: 'pre' },
		{ value: 'invariant', label: 'inv' },
	];

	function addItem() {
		items = [
			...items,
			{
				id: crypto.randomUUID(),
				criterion: '',
				type: 'postcondition',
				verification: { layer: 'L3_poster_review' },
				weight: 0,
				passThreshold: 0.8,
			},
		];
		normalizeWeights();
	}

	function removeItem(id: string) {
		items = items.filter((i: ChecklistItem) => i.id !== id);
		if (items.length > 0) normalizeWeights();
	}

	function normalizeWeights() {
		if (items.length === 0) return;
		const equal = +(1 / items.length).toFixed(2);
		items = items.map((item: ChecklistItem, i: number) => ({
			...item,
			weight: i === items.length - 1 ? +(1 - equal * (items.length - 1)).toFixed(2) : equal,
		}));
	}

	function updateLayer(id: string, layer: VerificationLayer) {
		items = items.map((item: ChecklistItem) => {
			if (item.id !== id) return item;
			const updated = { ...item, verification: { ...item.verification, layer } };
			if (layer === 'L1_deterministic') {
				if (!updated.bdd) updated.bdd = { given: '', when: '', then: '' };
				if (!updated.verification.automatedCheck) {
					updated.verification.automatedCheck = { type: 'schema', config: {} };
				}
			}
			return updated;
		});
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
		<div class="glass p-3 flex flex-col gap-2 ani" style="animation-delay: {idx * 50}ms">
			<div class="flex items-start gap-2">
				<span class="text-text-muted text-[10px] mt-1.5 shrink-0">{idx + 1}.</span>
				<div class="flex-1 flex flex-col gap-2">
					<input
						type="text"
						bind:value={item.criterion}
						placeholder="Describe the quality criterion..."
						class="w-full bg-surface-2 border border-border-dim/40 rounded px-2 py-1.5 text-sm text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none transition-colors"
					/>
					<div class="flex gap-2 flex-wrap items-center">
						<!-- Type selector -->
						<div class="flex gap-1">
							{#each types as t}
								<button
									onclick={() => (item.type = t.value)}
									class="text-[10px] px-1.5 py-0.5 rounded border transition-colors {item.type === t.value
										? 'border-accent/40 text-accent bg-accent-dim'
										: 'border-border-dim/30 text-text-muted hover:text-text-dim'}"
								>
									{t.label}
								</button>
							{/each}
						</div>
						<span class="text-border-dim/30">|</span>
						<!-- Layer selector -->
						<div class="flex gap-1">
							{#each layers as l}
								<button
									onclick={() => updateLayer(item.id, l.value)}
									class="text-[10px] px-1.5 py-0.5 rounded border transition-colors {item.verification.layer === l.value
										? 'border-accent/40 text-accent bg-accent-dim'
										: 'border-border-dim/30 text-text-muted hover:text-text-dim'}"
								>
									{l.label}
								</button>
							{/each}
						</div>
						<span class="text-border-dim/30">|</span>
						<!-- Weight -->
						<div class="flex items-center gap-1">
							<span class="text-[10px] text-text-muted">w:</span>
							<input
								type="number"
								bind:value={item.weight}
								min="0"
								max="1"
								step="0.05"
								class="w-14 bg-surface-2 border border-border-dim/40 rounded px-1 py-0.5 text-[10px] text-text focus:border-accent/40 focus:outline-none transition-colors"
							/>
						</div>
						<!-- Threshold -->
						<div class="flex items-center gap-1">
							<span class="text-[10px] text-text-muted">pass:</span>
							<input
								type="number"
								bind:value={item.passThreshold}
								min="0"
								max="1"
								step="0.1"
								class="w-14 bg-surface-2 border border-border-dim/40 rounded px-1 py-0.5 text-[10px] text-text focus:border-accent/40 focus:outline-none transition-colors"
							/>
						</div>
					</div>

					<!-- BDD fields for L1 items -->
					{#if item.verification.layer === 'L1_deterministic'}
						<div class="border-l-2 border-accent/30 pl-2 flex flex-col gap-1">
							<span class="text-[10px] text-accent/70">BDD Criteria (required for L1)</span>
							<div class="flex gap-1 items-center">
								<span class="text-[10px] text-text-muted w-10 shrink-0">Given</span>
								<input
									type="text"
									bind:value={item.bdd!.given}
									placeholder="Initial context..."
									class="flex-1 bg-surface-2 border border-border-dim/40 rounded px-2 py-1 text-[11px] text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none transition-colors"
								/>
							</div>
							<div class="flex gap-1 items-center">
								<span class="text-[10px] text-text-muted w-10 shrink-0">When</span>
								<input
									type="text"
									bind:value={item.bdd!.when}
									placeholder="Action or event..."
									class="flex-1 bg-surface-2 border border-border-dim/40 rounded px-2 py-1 text-[11px] text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none transition-colors"
								/>
							</div>
							<div class="flex gap-1 items-center">
								<span class="text-[10px] text-text-muted w-10 shrink-0">Then</span>
								<input
									type="text"
									bind:value={item.bdd!.then}
									placeholder="Expected outcome..."
									class="flex-1 bg-surface-2 border border-border-dim/40 rounded px-2 py-1 text-[11px] text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none transition-colors"
								/>
							</div>
						</div>
					{/if}

					<!-- AI prompt for L2 items -->
					{#if item.verification.layer === 'L2_ai_review'}
						<div class="border-l-2 border-accent/30 pl-2">
							<span class="text-[10px] text-accent/70">AI Evaluation Prompt</span>
							<input
								type="text"
								bind:value={item.verification.aiPrompt}
								placeholder="How should AI evaluate this criterion..."
								class="w-full bg-surface-2 border border-border-dim/40 rounded px-2 py-1 text-[11px] text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none mt-1 transition-colors"
							/>
						</div>
					{/if}
				</div>
				<button
					onclick={() => removeItem(item.id)}
					class="text-text-muted hover:text-rose-400 text-sm shrink-0 transition-colors"
				>
					&times;
				</button>
			</div>
		</div>
	{/each}

	{#if items.length === 0}
		<div class="glass p-4 text-center text-text-dim text-sm" style="border-style: dashed">
			No checklist items. Add at least one quality criterion.
		</div>
	{/if}
</div>
