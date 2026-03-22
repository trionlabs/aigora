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
		<span class="text-[10px] uppercase tracking-wider text-text-dim">Quality Checklist</span>
		<button
			onclick={addItem}
			class="text-[10px] text-accent hover:text-accent/80 border border-accent/30 px-2 py-0.5 hover:bg-accent/10 transition-colors"
		>
			+ add item
		</button>
	</div>

	{#each items as item, idx (item.id)}
		<div class="border border-border p-3 flex flex-col gap-2 ani" style="animation-delay: {idx * 50}ms">
			<div class="flex items-start gap-2">
				<span class="text-text-dim text-[10px] mt-1.5 shrink-0">{idx + 1}.</span>
				<div class="flex-1 flex flex-col gap-2">
					<input
						type="text"
						bind:value={item.criterion}
						placeholder="Describe the quality criterion..."
						class="w-full bg-surface-1 border border-border px-2 py-1.5 text-sm text-text placeholder:text-text-dim/50 focus:border-accent/50 focus:outline-none"
					/>
					<div class="flex gap-2 flex-wrap">
						<!-- Type selector -->
						<div class="flex gap-1">
							{#each types as t}
								<button
									onclick={() => (item.type = t.value)}
									class="text-[10px] px-1.5 py-0.5 border transition-colors {item.type === t.value
										? 'border-accent/50 text-accent bg-accent/10'
										: 'border-border text-text-dim hover:text-text'}"
								>
									{t.label}
								</button>
							{/each}
						</div>
						<span class="text-border">│</span>
						<!-- Layer selector -->
						<div class="flex gap-1">
							{#each layers as l}
								<button
									onclick={() => updateLayer(item.id, l.value)}
									class="text-[10px] px-1.5 py-0.5 border transition-colors {item.verification.layer === l.value
										? 'border-accent/50 text-accent bg-accent/10'
										: 'border-border text-text-dim hover:text-text'}"
								>
									{l.label}
								</button>
							{/each}
						</div>
						<span class="text-border">│</span>
						<!-- Weight -->
						<div class="flex items-center gap-1">
							<span class="text-[10px] text-text-dim">w:</span>
							<input
								type="number"
								bind:value={item.weight}
								min="0"
								max="1"
								step="0.05"
								class="w-14 bg-surface-1 border border-border px-1 py-0.5 text-[10px] text-text focus:border-accent/50 focus:outline-none"
							/>
						</div>
						<!-- Threshold -->
						<div class="flex items-center gap-1">
							<span class="text-[10px] text-text-dim">pass:</span>
							<input
								type="number"
								bind:value={item.passThreshold}
								min="0"
								max="1"
								step="0.1"
								class="w-14 bg-surface-1 border border-border px-1 py-0.5 text-[10px] text-text focus:border-accent/50 focus:outline-none"
							/>
						</div>
					</div>

					<!-- BDD fields for L1 items -->
					{#if item.verification.layer === 'L1_deterministic'}
						<div class="border-l-2 border-accent/30 pl-2 flex flex-col gap-1">
							<span class="text-[10px] text-accent/70">BDD Criteria (required for L1)</span>
							<div class="flex gap-1 items-center">
								<span class="text-[10px] text-text-dim w-10 shrink-0">Given</span>
								<input
									type="text"
									bind:value={item.bdd!.given}
									placeholder="Initial context..."
									class="flex-1 bg-surface-1 border border-border px-2 py-1 text-[11px] text-text placeholder:text-text-dim/50 focus:border-accent/50 focus:outline-none"
								/>
							</div>
							<div class="flex gap-1 items-center">
								<span class="text-[10px] text-text-dim w-10 shrink-0">When</span>
								<input
									type="text"
									bind:value={item.bdd!.when}
									placeholder="Action or event..."
									class="flex-1 bg-surface-1 border border-border px-2 py-1 text-[11px] text-text placeholder:text-text-dim/50 focus:border-accent/50 focus:outline-none"
								/>
							</div>
							<div class="flex gap-1 items-center">
								<span class="text-[10px] text-text-dim w-10 shrink-0">Then</span>
								<input
									type="text"
									bind:value={item.bdd!.then}
									placeholder="Expected outcome..."
									class="flex-1 bg-surface-1 border border-border px-2 py-1 text-[11px] text-text placeholder:text-text-dim/50 focus:border-accent/50 focus:outline-none"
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
								class="w-full bg-surface-1 border border-border px-2 py-1 text-[11px] text-text placeholder:text-text-dim/50 focus:border-accent/50 focus:outline-none mt-1"
							/>
						</div>
					{/if}
				</div>
				<button
					onclick={() => removeItem(item.id)}
					class="text-text-dim hover:text-red-400 text-sm shrink-0 transition-colors"
				>
					x
				</button>
			</div>
		</div>
	{/each}

	{#if items.length === 0}
		<div class="border border-dashed border-border p-4 text-center text-text-dim text-sm">
			No checklist items. Add at least one quality criterion.
		</div>
	{/if}
</div>
