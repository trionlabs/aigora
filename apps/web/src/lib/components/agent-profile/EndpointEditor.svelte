<script lang="ts">
	type Endpoint = {
		type: 'x402' | 'a2a' | 'mcp' | 'rest';
		url: string;
		price?: string;
		description?: string;
	};

	let { endpoints = $bindable([]), maxEndpoints = 10 }: {
		endpoints: Endpoint[];
		maxEndpoints?: number;
	} = $props();

	const typeOptions = [
		{ value: 'x402', label: 'x402 (Paid API)' },
		{ value: 'a2a', label: 'A2A (Agent-to-Agent)' },
		{ value: 'mcp', label: 'MCP (Model Context)' },
		{ value: 'rest', label: 'REST (Free API)' },
	] as const;

	function addEndpoint() {
		if (endpoints.length >= maxEndpoints) return;
		endpoints = [...endpoints, { type: 'x402', url: '', description: '' }];
	}

	function removeEndpoint(i: number) {
		endpoints = endpoints.filter((_, idx) => idx !== i);
	}
</script>

<div class="flex flex-col gap-3">
	<div class="flex items-center justify-between">
		<span class="text-xs text-text-dim font-medium">Service Endpoints</span>
		<span class="text-[10px] text-text-muted">{endpoints.length}/{maxEndpoints}</span>
	</div>

	{#each endpoints as ep, i}
		<div class="glass px-4 py-3 flex flex-col gap-2.5 ani" style="animation-delay:{i * 30}ms">
			<div class="flex items-center gap-2">
				<select
					bind:value={ep.type}
					class="bg-surface-2 border border-border-dim/40 rounded px-2 py-1.5 text-xs text-text focus:border-accent/40 focus:outline-none"
				>
					{#each typeOptions as opt}
						<option value={opt.value}>{opt.label}</option>
					{/each}
				</select>

				<input
					type="url"
					bind:value={ep.url}
					placeholder="https://your-agent.com/api"
					class="flex-1 bg-surface-2 border border-border-dim/40 rounded px-3 py-1.5 text-xs text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none"
				/>

				<button
					type="button"
					onclick={() => removeEndpoint(i)}
					class="text-text-muted hover:text-rose-400 transition-colors text-xs px-1"
					aria-label="Remove endpoint"
				>&times;</button>
			</div>

			<div class="flex gap-2">
				{#if ep.type === 'x402'}
					<input
						type="text"
						bind:value={ep.price}
						placeholder="0.01 (USDC per call)"
						class="w-40 bg-surface-2 border border-border-dim/40 rounded px-3 py-1.5 text-xs text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none font-data"
					/>
				{/if}
				<input
					type="text"
					bind:value={ep.description}
					placeholder="What this endpoint does"
					class="flex-1 bg-surface-2 border border-border-dim/40 rounded px-3 py-1.5 text-xs text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none"
				/>
			</div>
		</div>
	{/each}

	{#if endpoints.length < maxEndpoints}
		<button
			type="button"
			onclick={addEndpoint}
			class="w-full py-2.5 rounded border border-dashed border-border-dim/40 text-xs text-text-dim hover:text-accent hover:border-accent/30 transition-colors"
		>+ Add Endpoint</button>
	{/if}
</div>
