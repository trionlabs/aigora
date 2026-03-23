<script lang="ts">
	import { parseUnits, formatUnits } from 'viem';
	import { beforeNavigate } from '$app/navigation';
	import { wallet } from '$lib/wallet.svelte';
	import { EXPLORER_URL } from '$lib/network';
	import {
		TASK_REGISTRY, USDC_ADDRESS, USDC_DECIMALS,
		MIN_BUDGET_USDC, MAX_BUDGET_USDC, MIN_DEADLINE_HOURS,
		MAX_DESCRIPTION_LENGTH,
		ERC20_ABI, TASK_REGISTRY_ABI,
	} from '$lib/constants';
	import { defaultDraft, categoryNameToIndex, SUPER_CATEGORY_NAMES } from '@aigora/types';
	import { fetchWithPayment } from '$lib/x402-client';
	import type { TaskDraft, ChatMessage, TaskSpecV2, BudgetSuggestion } from '@aigora/types';
	import { Check, AlertTriangle } from 'lucide-svelte';
	import Breadcrumb from '$lib/components/Breadcrumb.svelte';
	import RegistrationBanner from '$lib/components/task-create/RegistrationBanner.svelte';
	import ComposePanel from '$lib/components/task-create/ComposePanel.svelte';
	import ReviewPanel from '$lib/components/task-create/ReviewPanel.svelte';
	import SubmitFlow from '$lib/components/task-create/SubmitFlow.svelte';

	import { browser } from '$app/environment';

	let { data } = $props();

	const DRAFT_KEY = 'aigora:task-draft';

	function loadDraft(): TaskDraft {
		if (!browser) return defaultDraft();
		try {
			const saved = localStorage.getItem(DRAFT_KEY);
			if (saved) {
				const parsed = JSON.parse(saved);
				return { ...defaultDraft(), ...parsed };
			}
		} catch {}
		return defaultDraft();
	}

	function saveDraft(d: TaskDraft) {
		if (!browser) return;
		try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch {}
	}

	function clearDraft() {
		if (!browser) return;
		try { localStorage.removeItem(DRAFT_KEY); } catch {}
	}

	// ── State ──
	let phase = $state<'compose' | 'review' | 'submitting' | 'done'>('compose');
	let draft = $state<TaskDraft>(loadDraft());
	let messages = $state<ChatMessage[]>([]);
	let streaming = $state(false);
	let submitState = $state({ step: '', error: null as string | null, txHash: null as string | null });
	let hasSavedDraft = $state(browser && !!localStorage.getItem(DRAFT_KEY));

	// Auto-save draft on changes (debounced 500ms)
	$effect(() => {
		const d = draft;
		if (phase === 'done') return;
		const timer = setTimeout(() => saveDraft(d), 500);
		return () => clearTimeout(timer);
	});

	let enriching = $state(false);
	let enrichAbort = $state<AbortController | null>(null);
	let chatAbort = $state<AbortController | null>(null);
	let budgetSuggestion = $state<BudgetSuggestion | null>(null);
	let specWarnings = $state<string[]>([]);

	// ── Navigation guard ──
	let hasUnsavedWork = $derived(phase === 'review' || phase === 'submitting');
	let showLeaveModal = $state(false);
	let pendingNavigation = $state<{ cancel: () => void; retry: () => void } | null>(null);

	beforeNavigate(({ cancel, willUnload, to }) => {
		if (!hasUnsavedWork) return;
		if (willUnload) return; // browser handles beforeunload
		cancel();
		pendingNavigation = {
			cancel: () => { showLeaveModal = false; pendingNavigation = null; },
			retry: () => {
				showLeaveModal = false;
				phase = 'compose'; // clear unsaved state so guard doesn't re-trigger
				if (to?.url) window.location.href = to.url.href;
			},
		};
		showLeaveModal = true;
	});

	$effect(() => {
		if (!hasUnsavedWork) return;
		const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); };
		window.addEventListener('beforeunload', handler);
		return () => window.removeEventListener('beforeunload', handler);
	});

	// ── Enrich (primary path) ──
	async function handleEnrich() {
		if (!wallet.isConnected) { submitState.error = 'Connect wallet to use AI features'; return; }
		if (draft.description.length < 10 || enriching) return;
		enriching = true;
		submitState.error = null;
		const abort = new AbortController();
		enrichAbort = abort;
		const timeout = setTimeout(() => abort.abort(), 30_000);
		try {
			const res = await fetchWithPayment('/api/ai/enrich', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ description: draft.description }),
				signal: abort.signal,
			});
			const data = await res.json();
			if (!data.ok) {
				submitState.error = data.error || 'Enrichment failed';
				return;
			}
			applySpec(data.spec, 'ai-enriched');
			if (data.spec.budgetSuggestion) budgetSuggestion = data.spec.budgetSuggestion;
			if (data.warnings?.length) specWarnings = data.warnings;
			else specWarnings = [];
			phase = 'review';
		} catch (e: any) {
			if (e.name === 'AbortError') {
				submitState.error = abort.signal.reason === 'user-cancelled'
					? 'Generation cancelled'
					: 'AI request timed out — try again or simplify your description';
			} else {
				submitState.error = e.message || 'Failed to enrich';
			}
		} finally {
			clearTimeout(timeout);
			enrichAbort = null;
			enriching = false;
		}
	}

	function cancelEnrich() {
		enrichAbort?.abort('user-cancelled');
	}

	// ── Chat (secondary path) ──
	async function handleChatSend(text: string) {
		if (!wallet.isConnected) { submitState.error = 'Connect wallet to use AI features'; return; }
		if (enriching) return; // Prevent race condition with concurrent enrich
		const msg: ChatMessage = { id: crypto.randomUUID(), role: 'user', content: text, timestamp: new Date().toISOString() };
		messages = [...messages, msg];
		streaming = true;
		const abort = new AbortController();
		chatAbort = abort;
		const timeout = setTimeout(() => abort.abort(), 60_000);
		try {
			const res = await fetch('/api/ai/chat', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					messages: messages.map(m => ({ role: m.role, content: m.content })),
					draft: phase === 'review' ? draft : undefined,
				}),
				signal: abort.signal,
			});
			if (!res.ok) throw new Error('AI chat failed');
			const reader = res.body!.getReader();
			const dec = new TextDecoder();
			let content = '';
			const assistantId = crypto.randomUUID();
			const assistantTs = new Date().toISOString();
			messages = [...messages, { id: assistantId, role: 'assistant', content: '', timestamp: assistantTs }];

			while (true) {
				const { done, value } = await reader.read();
				if (done) break;
				let changed = false;
				for (const line of dec.decode(value, { stream: true }).split('\n')) {
					if (line.startsWith('data: ') && line.slice(6) !== '[DONE]') {
						try {
							const p = JSON.parse(line.slice(6));
							if (p.text) { content += p.text; changed = true; }
						} catch { /* skip */ }
					}
				}
				if (changed) {
					messages = [...messages.slice(0, -1), { id: assistantId, role: 'assistant', content, timestamp: assistantTs }];
				}
			}

			// Try to extract spec from response
			const jsonMatch = content.match(/```json\n([\s\S]*?)\n```/);
			if (jsonMatch) {
				try {
					const spec = JSON.parse(jsonMatch[1]);
					applySpec(spec, 'ai-conversational');
					if (spec.budgetSuggestion) budgetSuggestion = spec.budgetSuggestion;
					if (phase === 'compose') phase = 'review';
				} catch { /* invalid JSON, user can still chat */ }
			}
		} catch (e: any) {
			const errMsg = e.name === 'AbortError'
				? 'Chat request timed out. Please try again.'
				: `Error: ${e.message}`;
			messages = [...messages, { id: crypto.randomUUID(), role: 'assistant', content: errMsg, timestamp: new Date().toISOString() }];
		} finally {
			clearTimeout(timeout);
			chatAbort = null;
			streaming = false;
		}
	}

	// ── Apply AI-generated spec to draft ──
	function applySpec(spec: any, source: TaskDraft['generatedBy']) {
		if (spec.title) draft.title = spec.title;
		if (spec.description) draft.description = spec.description;
		if (spec.category) draft.onChainCategory = categoryNameToIndex(spec.category);
		if (spec.elasticTags) draft.elasticTags = spec.elasticTags;
		if (spec.solverType) draft.solverType = spec.solverType;
		if (spec.deliverables?.length) draft.deliverables = spec.deliverables;
		if (spec.checklist?.length) draft.checklist = spec.checklist;
		if (spec.rules?.length) draft.rules = spec.rules;
		if (spec.requirements) draft.context = spec.requirements;
		draft.generatedBy = source;

		// Auto-fill budget from AI suggestion if user hasn't set one
		if (!draft.budget && spec.budgetSuggestion?.min) {
			draft.budget = String(spec.budgetSuggestion.min);
		}

		// Auto-fill deadline if empty (default 48h from now)
		if (!draft.deadline) {
			const d = new Date(Date.now() + 48 * 3_600_000);
			const p = (n: number) => n.toString().padStart(2, '0');
			draft.deadline = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
		}
	}

	// ── Submit ──
	function assertWallet(): boolean {
		if (!wallet.isConnected || !wallet.address || !wallet.walletClient || !wallet.publicClient) {
			submitState.error = 'Wallet disconnected. Please reconnect and try again.';
			phase = 'review';
			return false;
		}
		return true;
	}

	async function handleSubmit() {
		if (!wallet.isConnected) { await wallet.connect(); if (!wallet.isConnected) return; }
		if (wallet.chainId !== wallet.chain.id) { submitState.error = `Wrong network. Switch to ${wallet.chain.name}.`; return; }

		const err = validateSubmission();
		if (err) { submitState.error = err; return; }

		submitState = { step: '', error: null, txHash: null };
		phase = 'submitting';

		try {
			const spec: TaskSpecV2 = {
				specVersion: 2,
				title: draft.title,
				description: draft.description,
				category: draft.onChainCategory !== null
					? (SUPER_CATEGORY_NAMES[draft.onChainCategory] ?? 'Content')
					: 'Content',
				elasticTags: draft.elasticTags,
				solverType: draft.solverType,
				deliverables: draft.deliverables,
				requirements: draft.context,
				qualityCriteria: {},
				checklist: draft.checklist,
				rules: draft.rules,
				generatedBy: draft.generatedBy,
				conversationHash: messages.length > 0 ? await hashConversation(messages) : undefined,
				createdAt: new Date().toISOString(),
			};

			submitState.step = 'Uploading spec to IPFS...';
			const r = await fetch('/api/ipfs/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(spec) });
			if (!r.ok) throw new Error(`IPFS failed: ${await r.text()}`);
			const { cid } = await r.json();
			const budgetWei = parseUnits(draft.budget, USDC_DECIMALS);

			if (!assertWallet()) return;
			submitState.step = 'Verifying preconditions...';
			const pc = wallet.publicClient!;
			const addr = wallet.address!;
			const [bal, allow] = await Promise.all([
				pc.readContract({ address: USDC_ADDRESS, abi: ERC20_ABI, functionName: 'balanceOf', args: [addr] }),
				pc.readContract({ address: USDC_ADDRESS, abi: ERC20_ABI, functionName: 'allowance', args: [addr, TASK_REGISTRY] }),
			]);
			if ((bal as bigint) < budgetWei) throw new Error(`Insufficient USDC. Have ${formatUnits(bal as bigint, USDC_DECIMALS)}, need ${draft.budget}.`);

			if ((allow as bigint) < budgetWei) {
				if (!assertWallet()) return;
				submitState.step = 'Approve USDC — confirm in wallet...';
				const ah = await wallet.walletClient!.writeContract({ chain: wallet.chain, account: addr, address: USDC_ADDRESS, abi: ERC20_ABI, functionName: 'approve', args: [TASK_REGISTRY, budgetWei] });
				submitState.step = 'Waiting for approval...';
				await pc.waitForTransactionReceipt({ hash: ah });
			}

			if (!assertWallet()) return;
			submitState.step = 'Posting task — confirm in wallet...';
			const ts = BigInt(Math.floor(new Date(draft.deadline).getTime() / 1000));
			const ci = draft.onChainCategory ?? 1;
			const ph = await wallet.walletClient!.writeContract({ chain: wallet.chain, account: wallet.address!, address: TASK_REGISTRY, abi: TASK_REGISTRY_ABI, functionName: 'postTask', args: [cid, budgetWei, ts, ci, BigInt(draft.minReputation), USDC_ADDRESS] });
			submitState.step = 'Waiting for confirmation...';
			await wallet.publicClient!.waitForTransactionReceipt({ hash: ph });
			submitState.txHash = ph;
			clearDraft();
			phase = 'done';
		} catch (e: any) {
			submitState.error = e.shortMessage || e.message || 'Failed';
			phase = 'review';
		} finally {
			submitState.step = '';
		}
	}

	function validateSubmission(): string | null {
		if (!draft.title || draft.title.length < 3) return 'Title is too short';
		if (draft.description.length < 10) return 'Description too short';
		if (draft.description.length > MAX_DESCRIPTION_LENGTH) return `Too long (max ${MAX_DESCRIPTION_LENGTH})`;
		if (draft.deliverables.length === 0) return 'Add at least one deliverable';
		const b = parseFloat(draft.budget);
		if (isNaN(b) || b < MIN_BUDGET_USDC) return `Min: ${MIN_BUDGET_USDC} USDC`;
		if (b > MAX_BUDGET_USDC) return `Max: ${MAX_BUDGET_USDC} USDC`;
		if (!draft.deadline) return 'Set deadline';
		if (new Date(draft.deadline) <= new Date(Date.now() + MIN_DEADLINE_HOURS * 3600_000)) return `Deadline must be at least ${MIN_DEADLINE_HOURS}h from now`;
		return null;
	}

	async function hashConversation(msgs: ChatMessage[]): Promise<string> {
		const data = JSON.stringify(msgs.map(m => ({ role: m.role, content: m.content })));
		const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data));
		return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
	}

	function resetAll() {
		enrichAbort?.abort('user-cancelled');
		chatAbort?.abort();
		clearDraft();
		draft = defaultDraft();
		messages = [];
		streaming = false;
		submitState = { step: '', error: null, txHash: null };
		enriching = false;
		enrichAbort = null;
		chatAbort = null;
		budgetSuggestion = null;
		specWarnings = [];
		phase = 'compose';
	}
</script>

<svelte:head>
	<title>Create Task | Aigora</title>
</svelte:head>

<Breadcrumb items={[
	{ label: 'Tasks', href: '/tasks' },
	{ label: 'Create Task' },
]} />

<!-- Registration gate (only in compose/review) -->
{#if phase === 'compose' || phase === 'review'}
	<RegistrationBanner {wallet} />
{/if}

{#if phase === 'done'}
	<div class="flex flex-col items-center justify-center py-16 ani">
		<div class="w-16 h-16 rounded-full bg-accent/15 border border-accent/30 flex items-center justify-center mb-5">
			<Check size={32} strokeWidth={2.5} class="text-accent" />
		</div>
		<h2 class="text-xl font-bold text-white mb-1">Task Posted</h2>
		<p class="text-text-dim text-sm mb-6">Your task is live on the marketplace</p>
		<div class="glass px-6 py-4 mb-6 text-center">
			<div class="text-[10px] text-text-muted uppercase tracking-wider mb-1">Transaction</div>
			<a href="{EXPLORER_URL}/tx/{submitState.txHash}" target="_blank" class="text-accent text-xs font-data hover:underline break-all">{submitState.txHash}</a>
		</div>
		<div class="flex gap-3">
			<a href="/tasks" class="px-5 py-2.5 rounded bg-accent text-surface font-semibold text-xs hover:brightness-110 transition-all">View Tasks</a>
			<button onclick={resetAll} class="px-5 py-2.5 rounded border border-border-dim text-text-dim text-xs hover:text-white hover:border-border-glow transition-colors">Create Another</button>
		</div>
	</div>

{:else if phase === 'submitting'}
	<div class="py-12">
		<SubmitFlow submitting={true} submitStep={submitState.step} submitError={submitState.error} />
	</div>

{:else if phase === 'review'}
	<div class="mb-4 ani">
		<h2 class="text-base font-bold text-white">Review Task Specification</h2>
		<p class="text-text-dim text-xs mt-0.5">Edit any field, then post on-chain</p>
	</div>
	{#if specWarnings.length > 0}
		<div class="glass p-4 mb-4 ani" style="border-color: rgba(251,191,36,0.3)">
			<div class="text-[10px] text-amber-400 uppercase tracking-wider mb-1.5 font-medium">AI Auto-corrections</div>
			{#each specWarnings as warning}
				<p class="text-amber-300/80 text-xs leading-relaxed">{warning}</p>
			{/each}
		</div>
	{/if}
	<SubmitFlow submitting={false} submitStep="" submitError={submitState.error} />
	<ReviewPanel
		bind:draft
		bind:messages
		bind:streaming
		onSend={handleChatSend}
		onBack={() => { phase = 'compose'; submitState.error = null; }}
		onSubmit={handleSubmit}
		submitting={false}
		walletConnected={wallet.isConnected}
		{budgetSuggestion}
		platformFeeBps={data.platformFeeBps}
	/>

{:else}
	<!-- COMPOSE PHASE -->
	<div class="mb-4 ani">
		<h2 class="text-base font-bold text-white">Create Task</h2>
		<p class="text-text-dim text-xs mt-0.5">Describe what you need — AI will generate the full spec</p>
	</div>

	{#if hasSavedDraft && draft.description}
		<div class="glass px-4 py-3 mb-4 flex items-center justify-between ani" style="border-color: rgba(200,230,64,0.2)">
			<span class="text-xs text-text-dim">Unsaved draft restored</span>
			<button
				onclick={() => { draft = defaultDraft(); clearDraft(); hasSavedDraft = false; }}
				class="text-[10px] text-text-muted hover:text-rose-400 transition-colors"
			>Discard</button>
		</div>
	{/if}

	{#if submitState.error}
		<div class="glass p-4 mb-4 ani" style="border-color: rgba(251,113,133,0.3)">
			<p class="text-rose-400 text-sm">{submitState.error}</p>
		</div>
	{/if}

	<ComposePanel
		bind:description={draft.description}
		{enriching}
		walletConnected={wallet.isConnected}
		onEnrich={handleEnrich}
		onCancel={cancelEnrich}
		onConnect={() => { wallet.connect(); }}
	/>
{/if}

<!-- Unsaved work modal -->
{#if showLeaveModal && pendingNavigation}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="fixed inset-0 z-100 flex items-center justify-center p-4"
		onkeydown={(e) => { if (e.key === 'Escape') pendingNavigation?.cancel(); }}
	>
		<!-- Backdrop -->
		<div
			class="absolute inset-0 bg-surface/80 backdrop-blur-sm"
			onclick={() => pendingNavigation?.cancel()}
			role="presentation"
		></div>

		<!-- Dialog -->
		<div class="relative w-full max-w-sm" role="alertdialog" aria-labelledby="leave-title" aria-describedby="leave-desc">
			<div class="glass p-6 rounded-xl" style="border-color: rgba(251,191,36,0.2); background: rgba(14,16,24,0.95);">
				<!-- Warning icon -->
				<div class="w-10 h-10 rounded-full bg-amber-400/10 border border-amber-400/20 flex items-center justify-center mb-4">
					<AlertTriangle size={20} strokeWidth={1.5} class="text-amber-400" />
				</div>

				<h3 id="leave-title" class="text-sm font-bold text-white mb-1">Unsaved task spec</h3>
				<p id="leave-desc" class="text-text-dim text-xs leading-relaxed mb-5">
					Your AI-generated spec hasn't been posted yet. Leaving now will discard all changes.
				</p>

				<div class="flex gap-2.5">
					<button
						onclick={() => pendingNavigation?.cancel()}
						class="flex-1 px-4 py-2.5 rounded-lg bg-accent text-surface font-semibold text-xs hover:brightness-110 transition-all"
					>
						Stay & finish
					</button>
					<button
						onclick={() => pendingNavigation?.retry()}
						class="px-4 py-2.5 rounded-lg border border-border-dim/40 text-text-dim text-xs hover:text-rose-400 hover:border-rose-400/30 transition-colors"
					>
						Discard & leave
					</button>
				</div>
			</div>
		</div>
	</div>
{/if}
