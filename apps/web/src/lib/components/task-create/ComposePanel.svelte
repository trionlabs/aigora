<script lang="ts">
	import { MAX_DESCRIPTION_LENGTH } from '$lib/constants';

	let {
		description = $bindable(''), budget = $bindable(''), deadline = $bindable(''),
		solverType = $bindable('any'), minReputation = $bindable(0),
		enriching, chatOpen = $bindable(false), walletConnected = false,
		onEnrich, onChat,
	}: {
		description: string; budget: string; deadline: string; solverType: string;
		minReputation: number; enriching: boolean; chatOpen: boolean; walletConnected: boolean;
		onEnrich: () => void; onChat: () => void;
	} = $props();

	let charCount = $derived(description.length);
	let budgetNum = $derived(budget ? parseFloat(budget) : 0);
	let fee = $derived(budgetNum > 0 ? (budgetNum * 0.025).toFixed(4) : '0');
	let workerReceives = $derived(budgetNum > 0 ? (budgetNum * 0.975).toFixed(4) : '0');
	let canEnrich = $derived(description.length >= 10 && !enriching && walletConnected);
	const presets = [{ label: '24h', h: 24 }, { label: '48h', h: 48 }, { label: '1w', h: 168 }, { label: '30d', h: 720 }];
	const inputCls = 'w-full bg-surface-2 border border-border-dim/40 rounded px-3 py-2 text-sm text-text focus:border-accent/40 focus:outline-none transition-colors';

	function setDeadlinePreset(hours: number) {
		const d = new Date(Date.now() + hours * 3_600_000);
		const p = (n: number) => n.toString().padStart(2, '0');
		deadline = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
	}
</script>

<div class="flex flex-col gap-4">
	<div class="relative">
		<textarea bind:value={description} placeholder="What do you need done?" rows={5}
			maxlength={MAX_DESCRIPTION_LENGTH}
			class="{inputCls} px-4 py-3 placeholder:text-text-muted/50 resize-y"></textarea>
		<span class="absolute bottom-2 right-3 text-[10px] font-data {charCount > MAX_DESCRIPTION_LENGTH * 0.9 ? 'text-rose-400' : 'text-text-muted'}">
			{charCount}/{MAX_DESCRIPTION_LENGTH}
		</span>
	</div>

	<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
		<!-- Budget -->
		<div class="flex flex-col gap-1">
			<label class="text-[10px] text-text-dim uppercase tracking-wider">Budget</label>
			<div class="relative">
				<input type="text" inputmode="decimal" bind:value={budget} placeholder="0.00"
					class="{inputCls} pr-14 font-data placeholder:text-text-muted/50" />
				<span class="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-text-muted font-data">USDC</span>
			</div>
		</div>
		<!-- Deadline -->
		<div class="flex flex-col gap-1">
			<label class="text-[10px] text-text-dim uppercase tracking-wider">Deadline</label>
			<input type="datetime-local" bind:value={deadline} class="{inputCls} font-data" />
			<div class="flex gap-1 mt-0.5">
				{#each presets as preset}
					<button onclick={() => setDeadlinePreset(preset.h)}
						class="text-[9px] px-1.5 py-0.5 rounded border border-border-dim/30 text-text-muted hover:text-accent hover:border-accent/30 transition-colors">
						{preset.label}
					</button>
				{/each}
			</div>
		</div>
		<!-- Solver type -->
		<div class="flex flex-col gap-1">
			<label class="text-[10px] text-text-dim uppercase tracking-wider">Solver Type</label>
			<select bind:value={solverType} class={inputCls}>
				<option value="any">Any</option>
				<option value="human">Human</option>
				<option value="bot">Bot</option>
				<option value="human+bot">Human + Bot</option>
			</select>
		</div>
		<!-- Min Reputation -->
		<div class="flex flex-col gap-1">
			<label class="text-[10px] text-text-dim uppercase tracking-wider">
				Min Reputation <span class="text-accent font-data">{minReputation}</span>
			</label>
			<input type="range" min="0" max="100" step="1" bind:value={minReputation}
				class="w-full accent-accent mt-1" />
			<div class="flex justify-between text-[9px] text-text-muted font-data">
				<span>0</span><span>100</span>
			</div>
		</div>
	</div>

	{#if budgetNum > 0}
		<div class="glass px-4 py-2.5 ani">
			<div class="flex items-center gap-4 text-[11px] font-data flex-wrap">
				<span class="text-text-dim">Budget <span class="text-text-200">{budget} USDC</span></span>
				<span class="text-text-muted">|</span>
				<span class="text-text-dim">Fee 2.5% <span class="text-text-200">{fee}</span></span>
				<span class="text-text-muted">|</span>
				<span class="text-text-dim">Worker receives <span class="text-accent">{workerReceives}</span></span>
			</div>
		</div>
	{/if}

	<div class="flex items-center gap-3">
		<button onclick={onEnrich} disabled={!canEnrich}
			class="px-4 py-2 rounded bg-accent text-surface font-semibold text-xs hover:brightness-110 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
			title={!walletConnected ? 'Connect wallet first' : ''}>
			{enriching ? 'Enriching...' : 'Enrich Spec'}
		</button>
		<button onclick={onChat} disabled={!walletConnected}
			class="px-4 py-2 rounded border border-accent/30 text-accent text-xs font-medium hover:bg-accent-dim transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
			title={!walletConnected ? 'Connect wallet first' : ''}>
			Chat with AI
		</button>
		{#if !walletConnected}
			<span class="text-text-muted text-[10px]">Connect wallet to use AI features</span>
		{/if}
	</div>
</div>
