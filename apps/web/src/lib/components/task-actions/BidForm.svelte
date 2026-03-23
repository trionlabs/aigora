<script lang="ts">
	import type { ChecklistItem } from '@aigora/types';
	import { SEVERITY_META } from '$lib/constants';
	import { ChevronDown } from 'lucide-svelte';

	let {
		open = $bindable(false),
		maxBudget,
		loading = false,
		step = '',
		error = null,
		checklist = [],
		onSubmit,
		onClose,
	}: {
		open: boolean;
		maxBudget: number;
		loading?: boolean;
		step?: string;
		error?: string | null;
		checklist?: ChecklistItem[];
		onSubmit: (data: { price: string; estimatedHours: number; proposal: string }) => void;
		onClose: () => void;
	} = $props();

	let price = $state('');
	let estimatedHours = $state(24);
	let proposal = $state('');
	let showChecklist = $state(false);

	let sortedChecklist = $derived(
		[...(checklist ?? [])].sort((a, b) => (SEVERITY_META[a.severity]?.order ?? 9) - (SEVERITY_META[b.severity]?.order ?? 9))
	);
	let mustCount = $derived(sortedChecklist.filter(c => c.severity === 'must').length);

	let priceNum = $derived(parseFloat(price) || 0);
	let priceValid = $derived(priceNum > 0 && priceNum <= maxBudget);
	let proposalValid = $derived(proposal.trim().length >= 10);
	let canSubmit = $derived(priceValid && proposalValid && !loading);

	const inputCls = 'w-full bg-surface-2 border border-border-dim/40 rounded px-3 py-2 text-sm text-text focus:border-accent/40 focus:outline-none transition-colors';

	function handleSubmit() {
		if (!canSubmit) return;
		onSubmit({ price, estimatedHours, proposal: proposal.trim() });
	}

	function handleClose() {
		if (!loading) onClose();
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') handleClose();
	}
</script>

{#if open}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="fixed inset-0 z-100 flex items-center justify-center p-4"
		onkeydown={handleKeydown}
	>
		<div
			class="absolute inset-0 bg-surface/80 backdrop-blur-sm"
			onclick={handleClose}
			role="presentation"
		></div>

		<div class="relative w-full max-w-md" role="dialog" aria-labelledby="bid-title">
			<div class="glass p-6 rounded-xl" style="background: rgba(14,16,24,0.95);">
				<h3 id="bid-title" class="text-sm font-bold text-white mb-4">Place Bid</h3>

				<div class="flex flex-col gap-4">
					<!-- Price -->
					<div>
						<label for="bid-price" class="block text-[10px] text-text-muted uppercase tracking-wider mb-1.5">
							Price (USDC)
						</label>
						<div class="relative">
							<input
								id="bid-price"
								type="number"
								min="0"
								max={maxBudget}
								step="0.01"
								bind:value={price}
								placeholder="0.00"
								disabled={loading}
								class="{inputCls} pr-16 disabled:opacity-50"
							/>
							<span class="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-text-muted font-data">
								max {maxBudget}
							</span>
						</div>
						{#if price && !priceValid}
							<p class="text-rose-400 text-[10px] mt-1">
								{priceNum <= 0 ? 'Price must be greater than 0' : `Price cannot exceed budget of ${maxBudget} USDC`}
							</p>
						{/if}
					</div>

					<!-- Estimated Hours -->
					<div>
						<label for="bid-hours" class="block text-[10px] text-text-muted uppercase tracking-wider mb-1.5">
							Estimated Time (hours)
						</label>
						<input
							id="bid-hours"
							type="number"
							min="1"
							step="1"
							bind:value={estimatedHours}
							disabled={loading}
							class="{inputCls} disabled:opacity-50"
						/>
					</div>

					<!-- Proposal -->
					<div>
						<label for="bid-proposal" class="block text-[10px] text-text-muted uppercase tracking-wider mb-1.5">
							Proposal
						</label>
						<div class="relative">
							<textarea
								id="bid-proposal"
								rows={4}
								bind:value={proposal}
								placeholder="Describe your approach, relevant experience, and timeline..."
								disabled={loading}
								class="{inputCls} resize-y disabled:opacity-50"
							></textarea>
							{#if proposal.length > 0 && proposal.trim().length < 10}
								<p class="text-[10px] text-text-muted mt-1">
									{10 - proposal.trim().length} more chars needed
								</p>
							{/if}
						</div>
					</div>

					<!-- Requirements Checklist -->
					{#if sortedChecklist.length > 0}
						<div>
							<button
								class="flex items-center justify-between w-full text-left"
								onclick={() => showChecklist = !showChecklist}
							>
								<span class="text-[10px] text-text-muted uppercase tracking-wider">
									Requirements ({sortedChecklist.length}{mustCount > 0 ? `, ${mustCount} required` : ''})
								</span>
								<ChevronDown size={12} class="text-text-muted transition-transform {showChecklist ? 'rotate-180' : ''}" />
							</button>
							{#if showChecklist}
								<div class="flex flex-col gap-1.5 mt-2">
									{#each sortedChecklist as item (item.id)}
										{@const sev = SEVERITY_META[item.severity] ?? SEVERITY_META.must}
										<div class="flex items-start gap-2 px-3 py-2 rounded-lg border border-border-dim/20">
											<p class="flex-1 text-xs text-text-muted leading-relaxed">{item.criterion}</p>
											<span class="text-[9px] px-1.5 py-0.5 rounded-full border shrink-0 {sev.cls}">
												{sev.label}
											</span>
										</div>
									{/each}
								</div>
							{/if}
						</div>
					{/if}

					<!-- Error -->
					{#if error}
						<div class="glass p-3 rounded" style="border-color: rgba(251,113,133,0.3);">
							<p class="text-rose-400 text-xs">{error}</p>
						</div>
					{/if}

					<!-- Loading step -->
					{#if loading && step}
						<div class="flex items-center gap-2 py-1">
							<span class="w-3.5 h-3.5 border-2 border-accent border-t-transparent rounded-full animate-spin"></span>
							<span class="text-xs text-text-dim">{step}</span>
						</div>
					{/if}

					<!-- Actions -->
					<div class="flex gap-2.5 pt-1">
						<button
							onclick={handleSubmit}
							disabled={!canSubmit}
							class="flex-1 px-4 py-2.5 rounded-lg bg-accent text-surface font-semibold text-xs hover:brightness-110 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
						>
							{#if loading}
								<span class="flex items-center justify-center gap-2">
									<span class="w-3.5 h-3.5 border-2 border-surface border-t-transparent rounded-full animate-spin"></span>
									Submitting...
								</span>
							{:else}
								Submit Bid
							{/if}
						</button>
						<button
							onclick={handleClose}
							disabled={loading}
							class="px-4 py-2.5 rounded-lg border border-border-dim/40 text-text-dim text-xs hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
						>
							Cancel
						</button>
					</div>
				</div>
			</div>
		</div>
	</div>
{/if}
