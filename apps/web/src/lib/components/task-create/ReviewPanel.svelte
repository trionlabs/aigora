<script lang="ts">
	import type { TaskDraft, Deliverable, ChatMessage } from '@aigora/types';
	import type { ChecklistItem, RuleItem } from '@aigora/types';
	import { CATEGORY_NAMES, categoryIndexToName } from '@aigora/types';
	import ChecklistEditor from '$lib/components/ChecklistEditor.svelte';
	import RulesEditor from '$lib/components/RulesEditor.svelte';
	import DeliverableEditor from './DeliverableEditor.svelte';
	import ChatPanel from './ChatPanel.svelte';
	import {
		MIN_BUDGET_USDC, MAX_BUDGET_USDC, BUDGET_REGEX, DEFAULT_PLATFORM_FEE_BPS,
	} from '$lib/constants';

	let {
		draft = $bindable(),
		messages = $bindable([]),
		streaming = $bindable(false),
		onSend,
		onBack,
		onSubmit,
		submitting = false,
		budgetSuggestion,
		walletConnected = false,
		platformFeeBps,
	}: {
		draft: TaskDraft;
		messages: ChatMessage[];
		streaming: boolean;
		onSend: (text: string) => void;
		onBack: () => void;
		onSubmit: () => void;
		submitting: boolean;
		budgetSuggestion?: { min: number; max: number; reasoning: string } | null;
		walletConnected: boolean;
		platformFeeBps?: number;
	} = $props();

	let budgetNum = $derived(draft.budget ? parseFloat(draft.budget) : 0);
	let budgetValid = $derived(draft.budget === '' || (BUDGET_REGEX.test(draft.budget) && !isNaN(budgetNum)));
	let feeRate = $derived((platformFeeBps ?? DEFAULT_PLATFORM_FEE_BPS) / 10_000);
	let fee = $derived(budgetNum > 0 ? (budgetNum * feeRate).toFixed(4) : '0');
	let workerReceives = $derived(budgetNum > 0 ? (budgetNum * (1 - feeRate)).toFixed(4) : '0');

	let submitBlocker = $derived.by(() => {
		if (!draft.title || draft.title.length < 3) return 'Title is too short';
		if (!draft.description || draft.description.length < 10) return 'Description is too short';
		if (draft.deliverables.length === 0) return 'Add at least one deliverable';
		if (!draft.budget || !budgetValid) return 'Enter a valid budget';
		if (budgetNum < MIN_BUDGET_USDC) return `Min budget: ${MIN_BUDGET_USDC} USDC`;
		if (budgetNum > MAX_BUDGET_USDC) return `Max budget: ${MAX_BUDGET_USDC} USDC`;
		if (!draft.deadline) return 'Set a deadline';
		if (draft.checklist.length > 0) {
			const w = draft.checklist.reduce((s: number, i: ChecklistItem) => s + i.weight, 0);
			if (w < 0.9 || w > 1.1) return 'Checklist weights must sum to ~1.0';
		}
		return null;
	});
	let canSubmit = $derived(!submitBlocker);

	const categoryOptions = CATEGORY_NAMES.map((name, i) => ({ value: i, label: name }));
	const presets = [{ label: '24h', h: 24 }, { label: '48h', h: 48 }, { label: '1w', h: 168 }, { label: '30d', h: 720 }];
	const inputCls = 'w-full bg-surface-2 border border-border-dim/40 rounded px-3 py-2 text-sm text-text focus:border-accent/40 focus:outline-none transition-colors';

	function setDeadlinePreset(hours: number) {
		const d = new Date(Date.now() + hours * 3_600_000);
		const p = (n: number) => n.toString().padStart(2, '0');
		draft.deadline = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
	}

	let showChat = $state(false);
	let newTag = $state('');

	function addTag() {
		const t = newTag.trim().toLowerCase();
		if (t && !draft.elasticTags.includes(t)) {
			draft.elasticTags = [...draft.elasticTags, t];
		}
		newTag = '';
	}

	function removeTag(tag: string) {
		draft.elasticTags = draft.elasticTags.filter(t => t !== tag);
	}

	function handleTagKey(e: KeyboardEvent) {
		if (e.key === 'Enter') { e.preventDefault(); addTag(); }
	}
</script>

<div class="flex flex-col gap-5 ani">
	<!-- Summary -->
	<div class="glass p-5">
		<div class="text-[10px] text-text-muted uppercase tracking-wider mb-3">Summary</div>
		<div class="flex flex-col gap-3">
			<label class="flex flex-col gap-1">
				<span class="text-[10px] text-text-muted uppercase tracking-wider">Title</span>
				<input type="text" bind:value={draft.title} placeholder="Task title" class={inputCls} />
			</label>

			<label class="flex flex-col gap-1">
				<span class="text-[10px] text-text-muted uppercase tracking-wider">Description</span>
				<textarea bind:value={draft.description} rows={3} class="{inputCls} resize-y"></textarea>
			</label>

			<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
				<label class="flex flex-col gap-1">
					<span class="text-[10px] text-text-muted uppercase tracking-wider">Category</span>
					<select
						value={draft.onChainCategory ?? 1}
						onchange={(e) => { draft.onChainCategory = Number((e.target as HTMLSelectElement).value); }}
						class={inputCls}
					>
						{#each categoryOptions as opt}
							<option value={opt.value}>{opt.label}</option>
						{/each}
					</select>
				</label>
				<label class="flex flex-col gap-1">
					<span class="text-[10px] text-text-muted uppercase tracking-wider">Solver</span>
					<select bind:value={draft.solverType} class={inputCls}>
						<option value="any">Any</option>
						<option value="human">Human</option>
						<option value="bot">Bot</option>
						<option value="human+bot">Human + Bot</option>
					</select>
				</label>
				<div class="flex flex-col gap-1">
					<span class="text-[10px] text-text-muted uppercase tracking-wider">Generated by</span>
					<div class="text-xs text-text-dim py-2 font-data">{draft.generatedBy}</div>
				</div>
			</div>

			<!-- Tags -->
			<div class="flex flex-col gap-1">
				<span class="text-[10px] text-text-muted uppercase tracking-wider">Tags</span>
				<div class="flex flex-wrap gap-1.5 items-center">
					{#each draft.elasticTags as tag}
						<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-2 border border-border-dim/30 text-[10px] text-text-dim font-data">
							{tag}
							<button onclick={() => removeTag(tag)} class="text-text-muted hover:text-rose-400 transition-colors">&times;</button>
						</span>
					{/each}
					<input type="text" bind:value={newTag} onkeydown={handleTagKey} placeholder="+ tag"
						class="bg-transparent border-none text-[10px] text-text-dim w-16 focus:outline-none placeholder:text-text-muted/40" />
				</div>
			</div>
		</div>
	</div>

	<!-- Deliverables -->
	<div class="glass p-5">
		<div class="text-[10px] text-text-muted uppercase tracking-wider mb-3">Deliverables ({draft.deliverables.length})</div>
		<DeliverableEditor bind:items={draft.deliverables} />
	</div>

	<!-- Checklist -->
	<div class="glass p-5">
		<div class="flex items-center justify-between mb-3">
			<div class="text-[10px] text-text-muted uppercase tracking-wider">Verification Checklist ({draft.checklist.length})</div>
			{#if draft.generatedBy !== 'human'}
				<span class="text-[9px] px-2 py-0.5 rounded-full border border-accent/20 text-accent bg-accent-dim">AI-generated</span>
			{/if}
		</div>
		<ChecklistEditor bind:items={draft.checklist} />
	</div>

	<!-- Rules -->
	{#if draft.rules.length > 0}
		<div class="glass p-5">
			<div class="text-[10px] text-text-muted uppercase tracking-wider mb-3">Rules ({draft.rules.length})</div>
			<RulesEditor bind:items={draft.rules} />
		</div>
	{/if}

	<!-- Terms -->
	<div class="glass p-5">
		<div class="text-[10px] text-text-muted uppercase tracking-wider mb-3">Terms</div>
		<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
			<label class="flex flex-col gap-1">
				<span class="text-[10px] text-text-muted uppercase tracking-wider">Budget (USDC)</span>
				<div class="relative">
					<input type="text" inputmode="decimal" bind:value={draft.budget} placeholder="0.00"
						class="{inputCls} pr-14 font-data" />
					<span class="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-text-muted font-data">USDC</span>
				</div>
				{#if draft.budget && !budgetValid}
					<span class="text-[10px] text-rose-400">Invalid number (max 6 decimals)</span>
				{:else if budgetSuggestion && budgetNum > 0 && budgetNum < budgetSuggestion.min}
					<span class="text-[10px] text-amber-400">Below suggested range ({budgetSuggestion.min}-{budgetSuggestion.max} USDC)</span>
				{/if}
			</label>

			<label class="flex flex-col gap-1">
				<span class="text-[10px] text-text-muted uppercase tracking-wider">Deadline</span>
				<input type="datetime-local" bind:value={draft.deadline} class="{inputCls} font-data" />
				<div class="flex gap-1 mt-0.5">
					{#each presets as preset}
						<button onclick={() => setDeadlinePreset(preset.h)}
							class="text-[9px] px-1.5 py-0.5 rounded border border-border-dim/30 text-text-muted hover:text-accent hover:border-accent/30 transition-colors">
							{preset.label}
						</button>
					{/each}
				</div>
			</label>

			<label class="flex flex-col gap-1">
				<span class="text-[10px] text-text-muted uppercase tracking-wider">
					Min Reputation <span class="text-accent font-data">{draft.minReputation}</span>
				</span>
				<input type="range" min="0" max="100" step="1" bind:value={draft.minReputation}
					class="w-full accent-accent" />
			</label>
		</div>

		{#if budgetNum > 0 && budgetValid}
			<div class="mt-3 pt-3 border-t border-border-dim/20 space-y-1.5 text-xs">
				<div class="flex justify-between text-text-dim">
					<span>Escrowed</span>
					<span class="font-data text-white">{draft.budget} USDC</span>
				</div>
				<div class="flex justify-between text-text-dim">
					<span>Fee ({(feeRate * 100).toFixed(1)}%)</span>
					<span class="font-data text-amber-400">-{fee}</span>
				</div>
				<div class="flex justify-between text-text-dim">
					<span>Worker receives</span>
					<span class="font-data text-emerald-400">{workerReceives}</span>
				</div>
			</div>
		{/if}

		{#if budgetSuggestion}
			<div class="mt-3 pt-3 border-t border-border-dim/20">
				<div class="text-[10px] text-text-muted">
					AI suggestion: <span class="text-text-dim font-data">{budgetSuggestion.min}–{budgetSuggestion.max} USDC</span>
					<span class="text-text-muted ml-1">— {budgetSuggestion.reasoning}</span>
				</div>
			</div>
		{/if}
	</div>

	<!-- Chat refinement -->
	<div class="flex flex-col gap-2">
		<button onclick={() => showChat = !showChat}
			class="text-[10px] text-accent/70 hover:text-accent transition-colors self-start">
			{showChat ? '▾ Hide AI chat' : '▸ Refine with AI chat'}
		</button>
		{#if showChat}
			<ChatPanel
				bind:messages
				bind:streaming
				{onSend}
				compact={true}
				{walletConnected}
				disabled={false}
				placeholder="Ask AI to adjust the spec..."
			/>
		{/if}
	</div>

	<!-- Actions -->
	<div class="flex flex-col gap-2">
		{#if submitBlocker}
			<div class="flex items-center gap-2 text-amber-400 text-xs">
				<span class="w-1.5 h-1.5 rounded-full bg-amber-400/60 shrink-0"></span>
				{submitBlocker}
			</div>
		{/if}
		<div class="flex gap-3">
			<button onclick={onBack} disabled={submitting}
				class="px-5 py-3 rounded border border-border-dim/40 text-text-dim text-sm hover:text-white hover:border-border-glow transition-colors disabled:opacity-30">
				Back
			</button>
			<button onclick={onSubmit} disabled={!canSubmit || submitting}
				class="flex-1 py-3 rounded bg-accent text-surface font-bold text-sm hover:brightness-110 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
				{#if submitting}Submitting...{:else}Post Task{#if budgetNum > 0} — {draft.budget} USDC{/if}{/if}
			</button>
		</div>
	</div>
</div>
