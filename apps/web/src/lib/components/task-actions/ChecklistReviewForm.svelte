<script lang="ts">
	import type { ChecklistItem, ChecklistReview, ChecklistItemReview, L1CheckResult } from '@aigora/types';
	import { SEVERITY_META } from '$lib/constants';
	import { CheckCircle, XCircle, MinusCircle, ChevronDown } from 'lucide-svelte';

	let {
		open = $bindable(false),
		loading = false,
		step = '',
		error = null,
		checklist = [],
		deliverable = null,
		revisionCount = 0,
		l1Results = [] as L1CheckResult[],
		specIPFS = '',
		taskId = 0,
		onApprove,
		onRevision,
		onDispute,
		onClose,
	}: {
		open: boolean;
		loading?: boolean;
		step?: string;
		error?: string | null;
		checklist: ChecklistItem[];
		deliverable?: any;
		revisionCount?: number;
		l1Results?: L1CheckResult[];
		specIPFS?: string;
		taskId?: number;
		onApprove: (review: ChecklistReview) => void;
		onRevision: (review: ChecklistReview, feedback: string) => void;
		onDispute: (review: ChecklistReview) => void;
		onClose: () => void;
	} = $props();

	let reviews = $state<Record<string, { result: 'pass' | 'fail' | 'partial'; score: number; comment: string; source: 'poster' | 'l1' | 'l2' }>>({});
	let revisionFeedback = $state('');

	// ── L2 AI Review state ──
	let l2Results = $state<any[]>([]);
	let l2Loading = $state(false);
	let l2Score = $state<number | null>(null);
	let l2Error = $state<string | null>(null);

	let hasL2Items = $derived(
		checklist.some((item: any) => item.verification?.layer === 'L2_ai_review' && item.verification?.aiPrompt)
	);

	async function runAIReview() {
		if (!specIPFS || l2Loading) return;
		l2Loading = true;
		l2Error = null;
		try {
			const submissionPayload = deliverable
				? deliverable.deliverables?.length
					? { deliverables: deliverable.deliverables }
					: { text: typeof deliverable === 'string' ? deliverable : (deliverable.text ?? JSON.stringify(deliverable)) }
				: { text: '' };

			const res = await fetch('/api/verify/l2', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					taskId,
					specIPFS,
					submission: submissionPayload,
				}),
			});
			if (!res.ok) {
				const msg = res.status === 429 ? 'Rate limited — try again later' : 'AI review failed';
				throw new Error(msg);
			}
			const data = await res.json();
			l2Results = data.results;
			l2Score = data.weightedScore;

			// Pre-fill reviews from L2 (only items not already manually reviewed)
			const updated = { ...reviews };
			for (const r of data.results) {
				if (r.checklistItemId && (!updated[r.checklistItemId] || updated[r.checklistItemId].source !== 'poster')) {
					updated[r.checklistItemId] = {
						result: r.passed ? 'pass' : r.score >= 0.5 ? 'partial' : 'fail',
						score: r.passed ? 100 : Math.round(r.score * 100),
						comment: r.reasoning,
						source: 'l2',
					};
				}
			}
			reviews = updated;
		} catch (e: any) {
			l2Error = e.message ?? 'AI review failed';
			console.warn('L2 review error:', e.message);
		} finally {
			l2Loading = false;
		}
	}

	// Pre-populate reviews from L1 automated check results
	$effect(() => {
		if (l1Results.length > 0) {
			const updated = { ...reviews };
			for (const r of l1Results) {
				if (r.checklistItemId && checklist.some(item => item.id === r.checklistItemId)) {
					// Only pre-fill if poster hasn't manually reviewed yet
					if (!updated[r.checklistItemId] || updated[r.checklistItemId].source === 'l1') {
						updated[r.checklistItemId] = {
							result: r.passed ? 'pass' : 'fail',
							score: r.passed ? 100 : 0,
							comment: r.details || '',
							source: 'l1',
						};
					}
				}
			}
			reviews = updated;
		}
	});

	let expandedComment = $state<string | null>(null);
	let showDeliverable = $state(false);
	let pendingDecision = $state<'approve' | 'revision' | 'dispute' | null>(null);

	let sortedChecklist = $derived(
		[...checklist].sort((a, b) => (SEVERITY_META[a.severity]?.order ?? 9) - (SEVERITY_META[b.severity]?.order ?? 9))
	);

	let reviewedCount = $derived(Object.keys(reviews).length);
	let allReviewed = $derived(checklist.length > 0 && checklist.every(item => reviews[item.id]));

	let weightedScore = $derived.by(() => {
		return Math.round(checklist.reduce((sum, item) => {
			const r = reviews[item.id];
			return sum + item.weight * (r ? r.score : 0);
		}, 0));
	});

	let mustsFailed = $derived(
		checklist.some(item => item.severity === 'must' && reviews[item.id]?.result === 'fail')
	);

	let recommendation = $derived.by((): 'approve' | 'revision' | 'dispute' => {
		if (mustsFailed) return 'revision';
		if (weightedScore >= 70) return 'approve';
		if (weightedScore < 30) return 'dispute';
		return 'revision';
	});

	let scoreColor = $derived(
		weightedScore >= 70 ? 'text-emerald-400' : weightedScore >= 40 ? 'text-amber-400' : 'text-rose-400'
	);
	let scoreBg = $derived(
		weightedScore >= 70 ? 'bg-emerald-400/10 border-emerald-400/20' : weightedScore >= 40 ? 'bg-amber-400/10 border-amber-400/20' : 'bg-rose-400/10 border-rose-400/20'
	);

	let failedCriteria = $derived.by(() => {
		return checklist
			.filter(item => reviews[item.id]?.result === 'fail' || reviews[item.id]?.result === 'partial')
			.map(item => `- [${item.severity.toUpperCase()}] ${item.criterion}`)
			.join('\n');
	});

	function setReview(itemId: string, result: 'pass' | 'fail' | 'partial') {
		const existing = reviews[itemId];
		const score = result === 'pass' ? 100 : result === 'fail' ? 0 : (existing?.score ?? 50);
		reviews = { ...reviews, [itemId]: { result, score, comment: existing?.comment ?? '', source: 'poster' } };
	}

	function setPartialScore(itemId: string, score: number) {
		const existing = reviews[itemId];
		if (existing) {
			reviews = { ...reviews, [itemId]: { ...existing, score } };
		}
	}

	function setComment(itemId: string, comment: string) {
		const existing = reviews[itemId];
		if (existing) {
			reviews = { ...reviews, [itemId]: { ...existing, comment } };
		}
	}

	function buildReview(decision: 'approve' | 'revision' | 'dispute'): ChecklistReview {
		const items: ChecklistItemReview[] = checklist.map(item => {
			const r = reviews[item.id];
			return {
				checklistItemId: item.id,
				result: r?.result ?? 'fail',
				score: r?.score ?? 0,
				comment: r?.comment || undefined,
				source: r?.source ?? 'poster',
			};
		});

		return {
			type: 'checklist-review',
			taskId: 0, // will be set by parent
			reviewer: '', // will be set by parent
			revisionNumber: revisionCount,
			items,
			weightedScore,
			decision,
			timestamp: new Date().toISOString(),
		};
	}

	function handleApprove() {
		if (!allReviewed || mustsFailed || loading) return;
		onApprove(buildReview('approve'));
	}

	function handleRevision() {
		if (!allReviewed || loading) return;
		const feedback = revisionFeedback.trim() || failedCriteria || 'Please revise the submitted work.';
		onRevision(buildReview('revision'), feedback);
	}

	function handleDispute() {
		if (!allReviewed || loading) return;
		onDispute(buildReview('dispute'));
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

		<div class="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto" role="dialog" aria-labelledby="review-title">
			<div class="glass p-6 rounded-xl" style="background: rgba(14,16,24,0.95);">
				<div class="flex items-center justify-between mb-1">
					<h3 id="review-title" class="text-sm font-bold text-white">Review Submitted Work</h3>
					<button onclick={handleClose} disabled={loading} class="text-text-muted hover:text-white text-xs transition-colors">&times;</button>
				</div>
				<p class="text-text-dim text-xs leading-relaxed mb-4">
					Evaluate each checklist item, then choose an action.
				</p>

				<div class="flex flex-col gap-4">
					<!-- Deliverable preview -->
					{#if deliverable?.text}
						<div>
							<button
								class="flex items-center gap-2 text-[10px] text-text-muted uppercase tracking-wider hover:text-text-dim transition-colors"
								onclick={() => showDeliverable = !showDeliverable}
							>
								<ChevronDown size={12} class="transition-transform {showDeliverable ? 'rotate-180' : ''}" />
								Submitted Deliverable
							</button>
							{#if showDeliverable}
								<div class="mt-2 glass px-4 py-3 max-h-40 overflow-y-auto">
									<p class="text-xs text-text-dim leading-relaxed whitespace-pre-wrap">{deliverable.text}</p>
								</div>
							{/if}
						</div>
					{/if}

					<!-- Progress bar -->
					<div class="flex items-center justify-between">
						<span class="text-[10px] text-text-muted uppercase tracking-wider">
							Checklist Review
						</span>
						<span class="text-[10px] text-text-muted font-data">
							{reviewedCount}/{checklist.length} reviewed
						</span>
					</div>

					<!-- L2 AI Review button -->
					{#if hasL2Items && specIPFS}
						<div class="flex flex-col gap-2">
							<button
								type="button"
								onclick={runAIReview}
								disabled={l2Loading || loading}
								class="w-full py-2 rounded-lg text-xs font-semibold border border-violet-400/30 text-violet-400 hover:bg-violet-400/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
							>
								{#if l2Loading}
									<span class="w-3.5 h-3.5 border-2 border-violet-400 border-t-transparent rounded-full animate-spin"></span>
									AI reviewing...
								{:else}
									Run AI Review
								{/if}
							</button>
							{#if l2Error}
								<p class="text-[10px] text-rose-400">{l2Error}</p>
							{/if}
							{#if l2Score !== null}
								<div class="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-violet-400/20 bg-violet-400/5">
									<span class="text-[10px] text-text-muted">L2 AI Score</span>
									<span class="text-xs font-bold font-data {l2Score >= 70 ? 'text-emerald-400' : l2Score >= 40 ? 'text-amber-400' : 'text-rose-400'}">{l2Score}</span>
									<span class="text-[10px] text-text-muted">/100</span>
								</div>
							{/if}
						</div>
					{/if}

					<!-- Checklist items -->
					<div class="flex flex-col gap-2">
						{#each sortedChecklist as item (item.id)}
							{@const sev = SEVERITY_META[item.severity] ?? SEVERITY_META.must}
							{@const r = reviews[item.id]}
							{@const l1r = l1Results.find(lr => lr.checklistItemId === item.id)}
							{@const l2r = l2Results.find(lr => lr.checklistItemId === item.id)}
							<div class="glass rounded-lg transition-colors {r ? (r.result === 'pass' ? 'border-emerald-400/20' : r.result === 'fail' ? 'border-rose-400/20' : 'border-amber-400/20') : 'border-border-dim/20'}">
								<div class="px-4 py-3 flex items-start gap-3">
									<!-- Criterion & severity -->
									<div class="flex-1 min-w-0">
										<div class="flex items-start justify-between gap-2 mb-2">
											<p class="text-xs text-text-dim leading-relaxed">{item.criterion}</p>
											<div class="flex items-center gap-1.5 shrink-0">
												{#if l1r}
													<span class="text-[9px] px-1.5 py-0.5 rounded font-medium {l1r.passed ? 'bg-emerald-400/10 text-emerald-400' : 'bg-rose-400/10 text-rose-400'}">
														{l1r.passed ? 'L1 \u2713' : 'L1 \u2717'}
													</span>
												{/if}
												{#if l2r}
													<span class="text-[9px] px-1.5 py-0.5 rounded font-medium {l2r.passed ? 'bg-violet-400/10 text-violet-400' : l2r.score >= 0.5 ? 'bg-amber-400/10 text-amber-400' : 'bg-rose-400/10 text-rose-400'}" title="AI score: {Math.round(l2r.score * 100)}%">
														L2 {Math.round(l2r.score * 100)}%
													</span>
												{/if}
												<span class="text-[9px] px-1.5 py-0.5 rounded-full border {sev.cls}">
													{sev.label}
												</span>
											</div>
										</div>

										<!-- Pass / Partial / Fail buttons -->
										<div class="flex items-center gap-1.5">
											<button
												onclick={() => setReview(item.id, 'pass')}
												disabled={loading}
												class="flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-medium transition-all
													{r?.result === 'pass'
														? 'bg-emerald-400/15 text-emerald-400 border border-emerald-400/30'
														: 'text-text-muted hover:text-emerald-400 border border-border-dim/30 hover:border-emerald-400/30'}"
											>
												<CheckCircle size={11} />
												Pass
											</button>
											<button
												onclick={() => setReview(item.id, 'partial')}
												disabled={loading}
												class="flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-medium transition-all
													{r?.result === 'partial'
														? 'bg-amber-400/15 text-amber-400 border border-amber-400/30'
														: 'text-text-muted hover:text-amber-400 border border-border-dim/30 hover:border-amber-400/30'}"
											>
												<MinusCircle size={11} />
												Partial
											</button>
											<button
												onclick={() => setReview(item.id, 'fail')}
												disabled={loading}
												class="flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-medium transition-all
													{r?.result === 'fail'
														? 'bg-rose-400/15 text-rose-400 border border-rose-400/30'
														: 'text-text-muted hover:text-rose-400 border border-border-dim/30 hover:border-rose-400/30'}"
											>
												<XCircle size={11} />
												Fail
											</button>

											<!-- Comment toggle -->
											{#if r}
												<button
													onclick={() => expandedComment = expandedComment === item.id ? null : item.id}
													class="ml-auto text-[10px] text-text-muted hover:text-text-dim transition-colors"
												>
													{expandedComment === item.id ? 'Hide note' : '+ Note'}
												</button>
											{/if}
										</div>
									</div>
								</div>

								<!-- Partial score slider -->
								{#if r?.result === 'partial'}
									<div class="px-4 pb-3 flex items-center gap-3">
										<span class="text-[10px] text-text-muted w-8">Score</span>
										<input
											type="range"
											min="0"
											max="100"
											step="5"
											value={r.score}
											oninput={(e) => setPartialScore(item.id, parseInt((e.target as HTMLInputElement).value))}
											disabled={loading}
											class="flex-1 accent-amber-400 h-1.5 rounded-full appearance-none bg-surface-3 cursor-pointer"
										/>
										<span class="text-[10px] font-data text-amber-400 w-6 text-right">{r.score}</span>
									</div>
								{/if}

								<!-- Comment textarea -->
								{#if expandedComment === item.id && r}
									<div class="px-4 pb-3">
										<textarea
											rows={2}
											value={r.comment}
											oninput={(e) => setComment(item.id, (e.target as HTMLTextAreaElement).value)}
											placeholder="Optional note..."
											disabled={loading}
											class="w-full bg-surface-2 border border-border-dim/40 rounded px-3 py-2 text-xs text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none transition-colors resize-y"
										></textarea>
									</div>
								{/if}
							</div>
						{/each}
					</div>

					<!-- Score summary -->
					<div class="flex items-center justify-between px-4 py-3 rounded-lg border {scoreBg}">
						<div class="flex items-center gap-3">
							<span class="text-xs text-text-dim">Weighted Score</span>
							<span class="text-lg font-bold font-data {scoreColor}">{weightedScore}</span>
							<span class="text-xs text-text-muted">/100</span>
						</div>
						{#if allReviewed}
							<span class="text-[10px] px-2 py-0.5 rounded-full border {
								recommendation === 'approve' ? 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30' :
								recommendation === 'revision' ? 'text-amber-400 bg-amber-400/10 border-amber-400/30' :
								'text-rose-400 bg-rose-400/10 border-rose-400/30'
							}">
								{recommendation === 'approve' ? 'Recommend: Approve' :
								 recommendation === 'revision' ? 'Recommend: Revision' :
								 'Recommend: Dispute'}
							</span>
						{/if}
					</div>

					<!-- Must-have warning -->
					{#if mustsFailed}
						<div class="flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-rose-400 bg-rose-400/10 border border-rose-400/20">
							<XCircle size={14} />
							Required ("Must have") items failed — approval blocked.
						</div>
					{/if}

					<!-- Decision section -->
					{#if allReviewed}
						<!-- Revision feedback -->
						{#if pendingDecision === 'revision'}
							<div>
								<label class="block text-[10px] text-text-muted uppercase tracking-wider mb-1.5">
									Revision Feedback
								</label>
								<textarea
									rows={3}
									bind:value={revisionFeedback}
									placeholder={failedCriteria || 'Describe what needs to be revised...'}
									disabled={loading}
									class="w-full bg-surface-2 border border-border-dim/40 rounded px-3 py-2 text-xs text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none transition-colors resize-y"
								></textarea>
							</div>
						{/if}

						<div class="flex flex-col sm:flex-row gap-2 pt-1">
							{#if pendingDecision === 'revision'}
								<button
									onclick={handleRevision}
									disabled={loading}
									class="flex-1 px-4 py-2.5 rounded-lg bg-amber-500 text-surface font-semibold text-xs hover:brightness-110 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
								>
									{#if loading}
										<span class="flex items-center justify-center gap-2">
											<span class="w-3.5 h-3.5 border-2 border-surface border-t-transparent rounded-full animate-spin"></span>
											Submitting...
										</span>
									{:else}
										Confirm Revision Request
									{/if}
								</button>
								<button onclick={() => pendingDecision = null} disabled={loading} class="px-4 py-2.5 rounded-lg border border-border-dim/40 text-text-dim text-xs hover:text-white transition-colors disabled:opacity-50">Back</button>
							{:else if pendingDecision === 'dispute'}
								<button
									onclick={handleDispute}
									disabled={loading}
									class="flex-1 px-4 py-2.5 rounded-lg bg-rose-500 text-white font-semibold text-xs hover:brightness-110 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
								>
									{#if loading}
										<span class="flex items-center justify-center gap-2">
											<span class="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
											Opening Dispute...
										</span>
									{:else}
										Confirm Dispute
									{/if}
								</button>
								<button onclick={() => pendingDecision = null} disabled={loading} class="px-4 py-2.5 rounded-lg border border-border-dim/40 text-text-dim text-xs hover:text-white transition-colors disabled:opacity-50">Back</button>
							{:else}
								<button
									onclick={handleApprove}
									disabled={mustsFailed || loading}
									class="flex-1 px-4 py-2.5 rounded-lg bg-accent text-surface font-semibold text-xs hover:brightness-110 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
								>
									{#if loading}
										<span class="flex items-center justify-center gap-2">
											<span class="w-3.5 h-3.5 border-2 border-surface border-t-transparent rounded-full animate-spin"></span>
											Approving...
										</span>
									{:else}
										Approve & Pay
									{/if}
								</button>
								<button
									onclick={() => pendingDecision = 'revision'}
									disabled={loading}
									class="px-4 py-2.5 rounded-lg border border-border-dim/40 text-text-dim text-xs font-semibold hover:text-white hover:border-amber-400/30 transition-colors disabled:opacity-50"
								>
									Request Revision
								</button>
								<button
									onclick={() => pendingDecision = 'dispute'}
									disabled={loading}
									class="px-4 py-2.5 rounded-lg border border-rose-500/30 text-rose-400 text-xs font-semibold hover:bg-rose-500/10 transition-colors disabled:opacity-50"
								>
									Dispute
								</button>
							{/if}
						</div>
					{:else}
						<p class="text-[10px] text-text-muted text-center py-2">
							Review all {checklist.length} items to unlock actions.
						</p>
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

					<!-- Cancel -->
					{#if !pendingDecision}
						<button
							onclick={handleClose}
							disabled={loading}
							class="w-full px-4 py-2 rounded-lg border border-border-dim/40 text-text-dim text-xs hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
						>
							Cancel
						</button>
					{/if}
				</div>
			</div>
		</div>
	</div>
{/if}
