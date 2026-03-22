<script lang="ts">
	import type { Deliverable } from '@aigora/types';

	let { items = $bindable([]) } = $props<{ items: Deliverable[] }>();

	function addItem() {
		items = [
			...items,
			{ id: crypto.randomUUID(), title: '', description: '', format: '', acceptanceTest: '' },
		];
	}

	function removeItem(id: string) {
		items = items.filter((d: Deliverable) => d.id !== id);
	}
</script>

<div class="flex flex-col gap-2">
	<div class="flex items-center justify-between">
		<span class="text-[11px] font-medium text-text-dim">Deliverables</span>
		<button
			onclick={addItem}
			class="text-[10px] text-accent hover:text-accent/80 border border-accent/30 rounded px-2.5 py-1 hover:bg-accent-dim transition-colors"
		>
			+ Add Deliverable
		</button>
	</div>

	{#each items as item, idx (item.id)}
		<div class="glass p-4 flex flex-col gap-2.5 ani" style="animation-delay: {idx * 50}ms">
			<div class="flex items-center justify-between">
				<span class="text-[10px] text-text-muted font-data">#{idx + 1}</span>
				<button
					onclick={() => removeItem(item.id)}
					class="text-text-muted hover:text-rose-400 text-xs transition-colors"
				>
					remove
				</button>
			</div>

			<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
				<label class="flex flex-col gap-1">
					<span class="text-[10px] text-text-muted uppercase tracking-wider">Title</span>
					<input
						type="text"
						bind:value={item.title}
						placeholder="Deliverable title"
						class="w-full bg-surface-2 border border-border-dim/40 rounded px-2.5 py-1.5 text-sm text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none transition-colors"
					/>
				</label>
				<label class="flex flex-col gap-1">
					<span class="text-[10px] text-text-muted uppercase tracking-wider">Format</span>
					<input
						type="text"
						bind:value={item.format}
						placeholder="e.g. JSON, PDF, Markdown"
						class="w-full bg-surface-2 border border-border-dim/40 rounded px-2.5 py-1.5 text-sm text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none transition-colors"
					/>
				</label>
			</div>

			<label class="flex flex-col gap-1">
				<span class="text-[10px] text-text-muted uppercase tracking-wider">Description</span>
				<textarea
					bind:value={item.description}
					rows={2}
					placeholder="What this deliverable contains..."
					class="w-full bg-surface-2 border border-border-dim/40 rounded px-2.5 py-1.5 text-sm text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none transition-colors resize-y"
				></textarea>
			</label>

			<label class="flex flex-col gap-1">
				<span class="text-[10px] text-text-muted uppercase tracking-wider">Acceptance Test</span>
				<textarea
					bind:value={item.acceptanceTest}
					rows={2}
					placeholder="How to verify this deliverable is correct..."
					class="w-full bg-surface-2 border border-border-dim/40 rounded px-2.5 py-1.5 text-sm text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none transition-colors resize-y"
				></textarea>
			</label>
		</div>
	{/each}

	{#if items.length === 0}
		<div class="glass p-4 text-center text-text-dim text-sm" style="border-style: dashed">
			No deliverables defined. Add at least one.
		</div>
	{/if}
</div>
