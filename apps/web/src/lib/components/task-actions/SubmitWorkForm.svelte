<script lang="ts">
	import type { ChecklistItem, DeliverableSubmission } from '@aigora/types';
	import { SEVERITY_META } from '$lib/constants';

	interface Deliverable {
		id: string;
		title: string;
		format: string;
		description?: string;
	}

	let {
		open = $bindable(false),
		loading = false,
		step = '',
		error = null,
		checklist = [],
		deliverables = [],
		onSubmit,
		onClose,
	}: {
		open: boolean;
		loading?: boolean;
		step?: string;
		error?: string | null;
		checklist?: ChecklistItem[];
		deliverables?: Deliverable[];
		onSubmit: (text: string, deliverableInputs?: DeliverableSubmission[], selfAssessment?: Record<string, boolean>) => void;
		onClose: () => void;
	} = $props();

	let deliverable = $state('');
	let deliverableTexts = $state<Record<string, string>>({});
	let checks = $state<Record<string, boolean>>({});

	let hasDeliverables = $derived(deliverables.length > 0);

	let deliverableValid = $derived.by(() => {
		if (hasDeliverables) {
			return deliverables.every(d => (deliverableTexts[d.id] ?? '').trim().length >= 10);
		}
		return deliverable.trim().length >= 10;
	});
	let canSubmit = $derived(deliverableValid && !loading);

	let sortedChecklist = $derived(
		[...checklist].sort((a, b) => (SEVERITY_META[a.severity]?.order ?? 9) - (SEVERITY_META[b.severity]?.order ?? 9))
	);
	let checkedCount = $derived(Object.values(checks).filter(Boolean).length);

	const inputCls = 'w-full bg-surface-2 border border-border-dim/40 rounded px-3 py-2 text-sm text-text focus:border-accent/40 focus:outline-none transition-colors';

	function handleSubmit() {
		if (!canSubmit) return;
		const assessment = checklist.length > 0 ? checks : undefined;

		if (hasDeliverables) {
			const inputs: DeliverableSubmission[] = deliverables.map(d => ({
				deliverableId: d.id,
				title: d.title,
				format: d.format,
				content: (deliverableTexts[d.id] ?? '').trim(),
			}));
			const combined = inputs.map(i => `## ${i.title}\n${i.content}`).join('\n\n');
			onSubmit(combined, inputs, assessment);
		} else {
			onSubmit(deliverable.trim(), undefined, assessment);
		}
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

		<div class="relative w-full max-w-lg max-h-[85vh] overflow-y-auto" role="dialog" aria-labelledby="submit-work-title">
			<div class="glass p-6 rounded-xl" style="background: rgba(14,16,24,0.95);">
				<h3 id="submit-work-title" class="text-sm font-bold text-white mb-1">Submit Work</h3>
				<p class="text-text-dim text-xs leading-relaxed mb-4">
					Review the checklist, then provide your deliverable.
				</p>

				<div class="flex flex-col gap-4">
					{#if sortedChecklist.length > 0}
						<div>
							<div class="flex items-center justify-between mb-2">
								<span class="text-[10px] text-text-muted uppercase tracking-wider">Requirements Checklist</span>
								<span class="text-[10px] text-text-muted">{checkedCount}/{sortedChecklist.length}</span>
							</div>
							<div class="flex flex-col gap-1.5">
								{#each sortedChecklist as item (item.id)}
									{@const sev = SEVERITY_META[item.severity] ?? SEVERITY_META.must}
									<label class="flex items-start gap-2.5 px-3 py-2.5 rounded-lg border transition-colors cursor-pointer {checks[item.id] ? 'border-accent/30 bg-accent/4' : 'border-border-dim/20 hover:border-border-dim/40'}">
										<input
											type="checkbox"
											bind:checked={checks[item.id]}
											disabled={loading}
											class="mt-0.5 accent-accent shrink-0"
										/>
										<div class="flex-1 min-w-0">
											<p class="text-xs text-text-dim leading-relaxed">{item.criterion}</p>
										</div>
										<span class="text-[9px] px-1.5 py-0.5 rounded-full border shrink-0 {sev.cls}">
											{sev.label}
										</span>
									</label>
								{/each}
							</div>
						</div>
					{/if}

					{#if hasDeliverables}
						<div class="flex flex-col gap-3">
							<span class="text-[10px] text-text-muted uppercase tracking-wider">Deliverables</span>
							{#each deliverables as d, idx (d.id)}
								<div>
									<div class="flex items-center gap-2 mb-1.5">
										<span class="text-xs text-text-dim">{idx + 1}. {d.title}</span>
										<span class="text-[10px] font-data px-1.5 py-0.5 rounded-full border text-text-muted bg-surface-2 border-border-dim/40">{d.format}</span>
									</div>
									<textarea
										rows={4}
										bind:value={deliverableTexts[d.id]}
										placeholder={d.description || `Provide ${d.title} (${d.format})...`}
										disabled={loading}
										class="{inputCls} resize-y disabled:opacity-50"
									></textarea>
									{#if (deliverableTexts[d.id] ?? '').length > 0 && (deliverableTexts[d.id] ?? '').trim().length < 10}
										<p class="text-[10px] text-text-muted mt-1">
											{10 - (deliverableTexts[d.id] ?? '').trim().length} more chars needed
										</p>
									{/if}
								</div>
							{/each}
						</div>
					{:else}
						<div>
							<label for="deliverable-text" class="block text-[10px] text-text-muted uppercase tracking-wider mb-1.5">
								Deliverable
							</label>
							<div class="relative">
								<textarea
									id="deliverable-text"
									rows={5}
									bind:value={deliverable}
									placeholder="Describe the completed work, link to deliverable, or paste IPFS hash..."
									disabled={loading}
									class="{inputCls} resize-y disabled:opacity-50"
								></textarea>
								{#if deliverable.length > 0 && deliverable.trim().length < 10}
									<p class="text-[10px] text-text-muted mt-1">
										{10 - deliverable.trim().length} more chars needed
									</p>
								{/if}
							</div>
						</div>
					{/if}

					{#if error}
						<div class="glass p-3 rounded" style="border-color: rgba(251,113,133,0.3);">
							<p class="text-rose-400 text-xs">{error}</p>
						</div>
					{/if}

					{#if loading && step}
						<div class="flex items-center gap-2 py-1">
							<span class="w-3.5 h-3.5 border-2 border-accent border-t-transparent rounded-full animate-spin"></span>
							<span class="text-xs text-text-dim">{step}</span>
						</div>
					{/if}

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
								Submit Work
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
