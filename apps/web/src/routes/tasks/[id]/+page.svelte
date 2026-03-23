<script lang="ts">
	import { onMount } from 'svelte';
	import { wallet } from '$lib/wallet.svelte';
	import { addr, deadline, categoryLabel, categoryColor, statusLabel, statusColor, statusDot, categoryBorderColor, timeAgo } from '$lib/utils';
	import { useRealtimeChannel } from '$lib/realtime';
	import { transformBid } from '$lib/transforms';
	import type { RuleItem, ChecklistReview, DeliverableSubmission } from '@aigora/types';
	import { SEVERITY_META } from '$lib/constants';
	import Breadcrumb from '$lib/components/Breadcrumb.svelte';
	import TabNav from '$lib/components/TabNav.svelte';
	import { CheckCircle, ChevronDown } from 'lucide-svelte';
	import BidCard from '$lib/components/BidCard.svelte';
	import BidForm from '$lib/components/task-actions/BidForm.svelte';
	import ConfirmDialog from '$lib/components/task-actions/ConfirmDialog.svelte';
	import SubmitWorkForm from '$lib/components/task-actions/SubmitWorkForm.svelte';
	import RevisionForm from '$lib/components/task-actions/RevisionForm.svelte';
	import BudgetDisplay from '$lib/components/BudgetDisplay.svelte';
	import StickyActionBar from '$lib/components/StickyActionBar.svelte';
	import ActivityTimeline from '$lib/components/ActivityTimeline.svelte';
	import WorkerTypePill from '$lib/components/WorkerTypePill.svelte';
	import DeadlineCountdown from '$lib/components/DeadlineCountdown.svelte';
	import ChatPanel from '$lib/components/ChatPanel.svelte';
	import FeedbackForm from '$lib/components/task-actions/FeedbackForm.svelte';
	import ChecklistReviewForm from '$lib/components/task-actions/ChecklistReviewForm.svelte';
	import { executeTx, ensureAllowance } from '$lib/tx';
	import { TASK_REGISTRY, IDENTITY_REGISTRY, USDC_ADDRESS, USDC_DECIMALS, ERC20_ABI, TASK_REGISTRY_ABI, IDENTITY_LOOKUP_ABI, REPUTATION_REGISTRY_ABI } from '$lib/constants';
	import { CONTRACTS } from '$lib/network';
	import { fetchReputationBreakdown } from '$lib/data-client';
	import { parseUnits, keccak256, toBytes } from 'viem';
	import { bannerStore } from '$lib/banner.svelte';
	import TaskDetailBanner from '$lib/banner-content/TaskDetailBanner.svelte';

	let { data } = $props();

	// ── Realtime: live bids, task status, activity ──
	let liveBids = $state<any[]>([]);
	let liveActivity = $state<any[]>([]);
	let liveStatus = $state(0);
	let liveAcceptedBidder = $state<string | null>(null);
	let liveDeliverableIPFS = $state<string | null>(null);
	let liveRevisionCount = $state(0);
	let liveSubmissionDeadline = $state(0);

	// Streamed deliverable — resolves after page renders
	let resolvedDeliverable = $state<any>(null);

	// Sync live state when data changes (e.g. navigating between tasks)
	$effect(() => {
		liveBids = [...(data.task.bids || [])];
		liveActivity = [...(data.activity || [])];
		liveStatus = data.task.status;
		liveAcceptedBidder = data.task.acceptedBidder;
		liveDeliverableIPFS = data.task.deliverableIPFS;
		liveRevisionCount = data.task.revisionCount || 0;
		liveSubmissionDeadline = data.task.submissionDeadline || 0;
	});

	// Resolve streamed deliverable promise
	$effect(() => {
		resolvedDeliverable = null;
		data.deliverable.then((d: any) => { resolvedDeliverable = d; });
	});

	$effect(() => {
		bannerStore.set(TaskDetailBanner, { status: liveStatus });
		return () => bannerStore.clear();
	});

	let realtimeStatus = $state<import('$lib/realtime').RealtimeStatus>('connecting');

	// Reconnect realtime channel when task ID changes
	$effect(() => {
		const taskId = data.task.id;
		const { mount, destroy } = useRealtimeChannel(
			`task-${taskId}`,
			(ch) => ch
				.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'bids', filter: `task_id=eq.${taskId}` }, (payload) => {
					liveBids = [...liveBids, transformBid(payload.new as any)];
				})
				.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'bids', filter: `task_id=eq.${taskId}` }, (payload) => {
					liveBids = liveBids.map(b =>
						b.bidder.toLowerCase() === (payload.new as any).bidder?.toLowerCase()
							? transformBid(payload.new as any)
							: b
					);
				})
				.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'tasks', filter: `id=eq.${taskId}` }, (payload) => {
					liveStatus = (payload.new as any).status;
					liveAcceptedBidder = (payload.new as any).accepted_bidder;
					liveDeliverableIPFS = (payload.new as any).deliverable_ipfs ?? liveDeliverableIPFS;
					liveRevisionCount = (payload.new as any).revision_count ?? liveRevisionCount;
					liveSubmissionDeadline = (payload.new as any).submission_deadline ?? liveSubmissionDeadline;
				})
				.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'activity_feed', filter: `task_id=eq.${taskId}` }, (payload) => {
					liveActivity = [payload.new as any, ...liveActivity].slice(0, 50);
				}),
			(s) => { realtimeStatus = s; },
		);
		mount();
		return destroy;
	});

	// Reactive clock for deadline checks (updates every 30s)
	let now = $state(Date.now() / 1000);
	$effect(() => {
		const timer = setInterval(() => { now = Date.now() / 1000; }, 30_000);
		return () => clearInterval(timer);
	});

	let isOverdue = $derived(
		liveSubmissionDeadline > 0 &&
		(liveStatus === 1 || liveStatus === 3) &&
		now > liveSubmissionDeadline
	);

	// ── Action state ──
	let showBidForm = $state(false);
	let showLinkPrompt = $state(false);
	let showRegisterPrompt = $state(false);
	let pendingAgentId = $state<bigint>(0n);
	let linkingAgent = $state(false);
	let showSubmitWork = $state(false);
	let showRevision = $state(false);
	let showReview = $state(false);
	let showConfirm = $state(false);
	let pendingAction = $state<{ title: string; description: string; confirmLabel: string; variant: 'accent' | 'danger'; handler: () => Promise<void> } | null>(null);
	let txStep = $state('');
	let txError = $state<string | null>(null);
	let txPending = $state(false);

	// ── L1 Verification state ──
	let l1Results = $state<any[]>([]);

	// Auto-fetch L1 results when poster opens review
	$effect(() => {
		if (showReview && data.task.specIPFS && liveDeliverableIPFS && l1Results.length === 0) {
			fetch('/api/verify/l1', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					taskId: Number(data.task.id),
					specIPFS: data.task.specIPFS,
					submission: { text: liveDeliverableIPFS },
				}),
			})
				.then(r => r.ok ? r.json() : null)
				.then(d => { if (d?.results) l1Results = d.results; })
				.catch(() => {}); // non-blocking
		}
	});
	let bidDeposit = $state<bigint>(0n);

	// Read bidDepositAmount on mount
	onMount(async () => {
		if (wallet.publicClient) {
			try {
				const dep = await wallet.publicClient.readContract({
					address: TASK_REGISTRY,
					abi: TASK_REGISTRY_ABI,
					functionName: 'bidDepositAmount',
				});
				bidDeposit = dep as bigint;
			} catch {}
		}
	});

	let me = $derived(wallet.address?.toLowerCase() ?? '');
	let isPoster = $derived(Boolean(me && data.task.poster.toLowerCase() === me));
	let isAcceptedWorker = $derived(Boolean(me && liveAcceptedBidder?.toLowerCase() === me));
	let myBid = $derived(liveBids.find((b: any) => b.bidder.toLowerCase() === me));

	// Chat: show when task has accepted worker and user is poster or worker
	let showChat = $derived(liveStatus >= 1 && liveAcceptedBidder && (isPoster || isAcceptedWorker));
	let chatPeer = $derived.by((): `0x${string}` | null => {
		if (!showChat || !liveAcceptedBidder) return null;
		return (isPoster ? liveAcceptedBidder : data.task.poster) as `0x${string}`;
	});

	let activeTab = $state('description');
	let openDeliverable = $state(0);
	let tabs = $derived([
		{ id: 'description', label: 'Description' },
		{ id: 'bids', label: 'Bids', count: liveBids.length },
		{ id: 'activity', label: 'Activity', count: liveActivity.length },
		...(showChat ? [{ id: 'chat', label: 'Chat' }] : []),
	]);

	let title = $derived(data.spec?.title || `Task #${data.task.id} · ${categoryLabel[data.task.category] || 'Task'}`);


	// Rules grouped by severity
	let rulesBySeverity = $derived.by(() => {
		const rules: RuleItem[] = data.spec?.rules || [];
		return {
			must: rules.filter(r => r.severity === 'must'),
			should: rules.filter(r => r.severity === 'should'),
			niceToHave: rules.filter(r => r.severity === 'nice-to-have'),
		};
	});

	// solverType restriction — determines who can bid
	let solverType = $derived(data.spec?.solverType || 'any');
	let solverRestriction = $derived.by(() => {
		if (solverType === 'human') return 'Only verified humans can bid on this task';
		if (solverType === 'bot') return 'Only AI agents can bid on this task';
		return null;
	});

	// ── Feedback state ──
	let showFeedback = $state(false);
	let feedbackPending = $state(false);
	let feedbackKey = $derived(`aigora:feedback:${data.task.id}`);
	let feedbackDone = $state(false);

	// Sync feedbackDone with localStorage when task changes
	$effect(() => {
		feedbackDone = typeof localStorage !== 'undefined' && localStorage.getItem(feedbackKey) === '1';
	});
	let feedbackError = $state<string | null>(null);

	let canGiveFeedback = $derived(
		(liveStatus === 4 || liveStatus === 5) && (isPoster || isAcceptedWorker) && !feedbackDone
	);
	let feedbackRecipientLabel = $derived(isPoster ? 'the worker' : 'the poster');

	async function handleFeedback(fb: { quality: number; timeliness: number; comment: string }) {
		if (!wallet.walletClient || !wallet.publicClient) return;
		feedbackPending = true;
		feedbackError = null;

		try {
			const avgScore = Math.round((fb.quality + fb.timeliness) / 2);
			const recipientAddr = isPoster ? liveAcceptedBidder : data.task.poster;
			if (!recipientAddr) throw new Error('No recipient address');

			const agentId = await wallet.publicClient.readContract({
				address: CONTRACTS.identityRegistry,
				abi: IDENTITY_LOOKUP_ABI,
				functionName: 'getAgentId',
				args: [recipientAddr as `0x${string}`],
			}) as bigint;

			if (!agentId || agentId === 0n) throw new Error('Recipient is not a registered agent');

			const feedbackHash = fb.comment
				? keccak256(toBytes(fb.comment))
				: ('0x' + '0'.repeat(64)) as `0x${string}`;

			// Upload feedback details to IPFS if comment provided
			let feedbackURI = '';
			if (fb.comment.trim()) {
				try {
					const res = await fetch('/api/ipfs/feedback', {
						method: 'POST',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify({ taskId: data.task.id, comment: fb.comment, score: avgScore, timestamp: Date.now() }),
					});
					if (res.ok) {
						const { cid } = await res.json();
						feedbackURI = `ipfs://${cid}`;
					}
				} catch { /* IPFS upload is best-effort, feedback still goes on-chain */ }
			}

			await executeTx({
				walletClient: wallet.walletClient!,
				publicClient: wallet.publicClient!,
				chain: wallet.chain,
				account: wallet.address!,
				address: CONTRACTS.reputationRegistry,
				abi: REPUTATION_REGISTRY_ABI,
				functionName: 'giveFeedback',
				args: [agentId, BigInt(avgScore), 0, 'starred', '', '', feedbackURI, feedbackHash],
			});
			if (typeof localStorage !== 'undefined') localStorage.setItem(feedbackKey, '1');
			feedbackDone = true;
			showFeedback = false;
		} catch (e: any) {
			feedbackError = e.shortMessage || e.message || 'Feedback submission failed';
		} finally {
			feedbackPending = false;
		}
	}

	// ── Context-aware actions ──
	type ActionButton = { label: string; onclick: () => void; variant?: 'accent' | 'danger' | 'secondary'; disabled?: boolean };
	let actions = $derived.by((): { primary: ActionButton | null; secondaries: ActionButton[] } => {
		const s = liveStatus;
		// Status 0: Open
		if (s === 0 && !isPoster && !myBid) {
			return { primary: { label: 'Place Bid', onclick: openBidForm }, secondaries: [] };
		}
		if (s === 0 && !isPoster && myBid) {
			return {
				primary: {
					label: 'Withdraw Bid',
					variant: 'danger',
					onclick: () => openConfirm('Withdraw Bid', 'Are you sure you want to withdraw your bid? Your deposit will be returned.', 'Withdraw', 'danger', handleWithdrawBid),
				},
				secondaries: [],
			};
		}
		if (s === 0 && isPoster) {
			return {
				primary: {
					label: 'Cancel Task',
					variant: 'danger',
					onclick: () => openConfirm('Cancel Task', 'Are you sure you want to cancel this task? Escrowed funds will be refunded.', 'Cancel Task', 'danger', handleCancel),
				},
				secondaries: [],
			};
		}
		if ((s === 1 || s === 3) && isPoster && isOverdue) {
			return {
				primary: {
					label: 'Expire Overdue Task',
					variant: 'danger',
					onclick: () => openConfirm('Expire Overdue Task', 'The worker missed the submission deadline. Expire this task to reclaim your escrowed funds.', 'Expire Task', 'danger', handleExpireSubmission),
				},
				secondaries: [],
			};
		}
		// Status 1: Active (worker accepted)
		if (s === 1 && isAcceptedWorker) {
			return { primary: { label: 'Submit Work', onclick: () => { showSubmitWork = true; } }, secondaries: [] };
		}
		// Status 2: Under Review
		if (s === 2 && isPoster) {
			const hasChecklist = (data.spec?.checklist?.length ?? 0) > 0;
			if (hasChecklist) {
				// Checklist-driven review: all actions inside ChecklistReviewForm
				return {
					primary: { label: 'Review Work', onclick: () => { showReview = true; } },
					secondaries: [],
				};
			}
			return {
				primary: {
					label: 'Approve',
					onclick: () => openConfirm('Approve Work', 'Approve the submitted deliverable and release payment to the worker.', 'Approve & Pay', 'accent', handleApprove),
				},
				secondaries: [
					{
						label: 'Request Revision',
						variant: 'secondary',
						onclick: () => { showRevision = true; },
					},
					{
						label: 'Dispute',
						variant: 'danger',
						onclick: () => openConfirm('Open Dispute', 'Open a dispute for this task. A resolver will review the case.', 'Open Dispute', 'danger', handleDispute),
					},
				],
			};
		}
		if (s === 2 && isAcceptedWorker) {
			return {
				primary: {
					label: 'Dispute',
					variant: 'danger',
					onclick: () => openConfirm('Open Dispute', 'Open a dispute for this task. A resolver will review the case.', 'Open Dispute', 'danger', handleDispute),
				},
				secondaries: [],
			};
		}
		// Status 3: Revision requested
		if (s === 3 && isAcceptedWorker) {
			return { primary: { label: 'Resubmit Work', onclick: () => { showSubmitWork = true; } }, secondaries: [] };
		}
		// Terminal states — show feedback CTA if eligible
		if (s === 4) return {
			primary: canGiveFeedback
				? { label: 'Give Feedback', onclick: () => { showFeedback = true; } }
				: { label: 'Completed', onclick: () => {}, disabled: true },
			secondaries: [],
		};
		if (s === 5) return {
			primary: canGiveFeedback
				? { label: 'Give Feedback', onclick: () => { showFeedback = true; } }
				: { label: 'Auto-Approved', onclick: () => {}, disabled: true },
			secondaries: [],
		};
		if (s === 6) return { primary: { label: 'Cancelled', onclick: () => {}, disabled: true }, secondaries: [] };
		if (s === 7) return { primary: { label: 'Expired', onclick: () => {}, disabled: true }, secondaries: [] };
		if (s === 8) {
			if (data.dispute?.resolution && data.dispute.resolution > 0) {
				const label = data.dispute.resolution === 1 ? 'Resolved: Favor Poster'
					: data.dispute.resolution === 2 ? 'Resolved: Favor Worker'
					: 'Resolved: Split';
				return { primary: { label, onclick: () => {}, disabled: true }, secondaries: [] };
			}
			return { primary: { label: 'Disputed — Awaiting Resolution', onclick: () => {}, disabled: true }, secondaries: [] };
		}
		return { primary: null, secondaries: [] };
	});

	// ── ConfirmDialog helper ──
	function openConfirm(title: string, description: string, confirmLabel: string, variant: 'accent' | 'danger', handler: () => Promise<void>) {
		pendingAction = { title, description, confirmLabel, variant, handler };
		showConfirm = true;
	}

	// ── Shared tx lifecycle wrapper ──
	async function taskAction(
		stepLabel: string,
		fn: string,
		args: unknown[],
		opts?: { closeModal?: () => void },
	) {
		txPending = true;
		txError = null;
		try {
			txStep = `${stepLabel} — confirm in wallet...`;
			await executeTx({
				walletClient: wallet.walletClient!,
				publicClient: wallet.publicClient!,
				chain: wallet.chain,
				account: wallet.address!,
				address: TASK_REGISTRY,
				abi: TASK_REGISTRY_ABI,
				functionName: fn,
				args,
				onStep: (s) => txStep = s,
			});
			opts?.closeModal?.();
		} catch (e: any) {
			txError = e.shortMessage || e.message;
		} finally {
			txPending = false;
			txStep = '';
		}
	}

	async function uploadToIPFS(type: string, text: string): Promise<string> {
		const r = await fetch('/api/ipfs/upload', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ type, text }),
		});
		if (!r.ok) throw new Error('IPFS upload failed');
		const { cid } = await r.json();
		return cid;
	}

	// ── Agent link check before bidding ──
	async function openBidForm() {
		if (!wallet.address || !wallet.publicClient) {
			txError = 'Connect your wallet first';
			return;
		}

		// solverType gate (UI-only — contract has no solverType concept)
		if (solverType === 'human') {
			try {
				const res = await fetch(`/api/kyc/check?address=${wallet.address}`);
				const { verified, kycLevel, requiredLevel } = await res.json();
				if (!verified || (kycLevel ?? 0) < (requiredLevel ?? 1)) {
					txError = 'This task requires KYC verification (18+ & OFAC clean). Complete verification at /kyc first.';
					return;
				}
			} catch {
				txError = 'Could not verify KYC status. Try again.';
				return;
			}
		} else if (solverType === 'bot') {
			try {
				const res = await fetch(`/api/kyc/check?address=${wallet.address}`);
				const { verified } = await res.json();
				if (verified) {
					txError = 'This task is for AI agents only. Verified humans cannot bid.';
					return;
				}
			} catch { /* non-blocking: allow bid if check fails */ }
		}

		try {
			const hasId = await wallet.publicClient.readContract({
				address: TASK_REGISTRY,
				abi: TASK_REGISTRY_ABI,
				functionName: 'hasAgentId',
				args: [wallet.address],
			}) as boolean;
			if (hasId) {
				// UX guard: warn before contract reverts (on-chain minReputation enforced in TaskRegistry.placeBid)
				if (data.task.minReputation > 0) {
					const rep = await fetchReputationBreakdown(wallet.address!);
					if (rep.overall < data.task.minReputation) {
						txError = `Your reputation (${rep.overall}/100) is below the minimum required (${data.task.minReputation}/100). Build reputation by completing tasks first.`;
						return;
					}
				}
				showBidForm = true;
				return;
			}
		} catch (e: any) {
			// hasAgentId might not exist on older contracts — fall through to getAgentId check
			// But if it's a clear network error, inform the user
			if (e?.message?.includes('fetch') || e?.message?.includes('network') || e?.message?.includes('timeout')) {
				txError = 'Network error — please check your connection and try again.';
				return;
			}
		}

		// Not linked — check if registered on ERC-8004 Identity Registry
		try {
			const agentId = await wallet.publicClient.readContract({
				address: IDENTITY_REGISTRY,
				abi: IDENTITY_LOOKUP_ABI,
				functionName: 'getAgentId',
				args: [wallet.address],
			}) as bigint;
			pendingAgentId = agentId;
			showLinkPrompt = true;
		} catch (e: any) {
			// getAgentId reverts if not registered — that's expected
			// But network errors should not trigger registration prompt
			if (e?.message?.includes('fetch') || e?.message?.includes('network') || e?.message?.includes('timeout')) {
				txError = 'Network error — please check your connection and try again.';
				return;
			}
			showRegisterPrompt = true;
		}
	}

	async function handleLinkAgent() {
		if (!wallet.walletClient || !wallet.publicClient) return;
		linkingAgent = true;
		txError = null;
		try {
			await executeTx({
				walletClient: wallet.walletClient,
				publicClient: wallet.publicClient,
				chain: wallet.chain,
				account: wallet.address!,
				address: TASK_REGISTRY,
				abi: TASK_REGISTRY_ABI,
				functionName: 'setAgentId',
				args: [pendingAgentId],
			});
			showLinkPrompt = false;
			showBidForm = true;
		} catch (e: any) {
			txError = e.shortMessage || e.message;
		} finally {
			linkingAgent = false;
		}
	}

	// ── Action handlers ──
	async function handleBid(bidData: { price: string; estimatedHours: number; proposal: string }) {
		txPending = true;
		txError = null;
		try {
			txStep = 'Uploading proposal...';
			const cid = await uploadToIPFS('proposal', bidData.proposal);

			await ensureAllowance({
				walletClient: wallet.walletClient!,
				publicClient: wallet.publicClient!,
				chain: wallet.chain,
				account: wallet.address!,
				token: USDC_ADDRESS,
				spender: TASK_REGISTRY,
				amount: bidDeposit,
				abi: ERC20_ABI,
				onStep: (s) => txStep = s,
			});

			txStep = 'Placing bid — confirm in wallet...';
			await executeTx({
				walletClient: wallet.walletClient!,
				publicClient: wallet.publicClient!,
				chain: wallet.chain,
				account: wallet.address!,
				address: TASK_REGISTRY,
				abi: TASK_REGISTRY_ABI,
				functionName: 'bid',
				args: [BigInt(data.task.id), parseUnits(bidData.price, USDC_DECIMALS), BigInt(bidData.estimatedHours * 3600), cid],
				onStep: (s) => txStep = s,
			});
			showBidForm = false;
		} catch (e: any) {
			txError = e.shortMessage || e.message;
		} finally {
			txPending = false;
			txStep = '';
		}
	}

	async function handleAcceptBid(bidder: string) {
		await taskAction('Accepting bid', 'acceptBid', [BigInt(data.task.id), bidder as `0x${string}`]);
	}

	async function handleWithdrawBid() {
		await taskAction('Withdrawing bid', 'withdrawBid', [BigInt(data.task.id)], { closeModal: () => { showConfirm = false; } });
	}

	async function handleSubmitWork(text: string, deliverableInputs?: DeliverableSubmission[], selfAssessment?: Record<string, boolean>) {
		txPending = true;
		txError = null;
		try {
			txStep = 'Uploading deliverable...';

			let uploadBody: any;
			if (deliverableInputs && deliverableInputs.length > 0) {
				// Structured WorkSubmission
				uploadBody = {
					type: 'work-submission',
					specVersion: 2,
					taskId: Number(data.task.id),
					deliverables: deliverableInputs,
					selfAssessment: selfAssessment ?? {},
					submittedAt: new Date().toISOString(),
					revisionNumber: liveRevisionCount,
				};
			} else {
				// Legacy single-text format
				uploadBody = { type: 'deliverable', text };
				if (selfAssessment) uploadBody.selfAssessment = selfAssessment;
			}

			const r = await fetch('/api/ipfs/upload', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(uploadBody),
			});
			if (!r.ok) throw new Error('IPFS upload failed');
			const { cid } = await r.json();
			txStep = 'Submitting work — confirm in wallet...';
			await executeTx({
				walletClient: wallet.walletClient!,
				publicClient: wallet.publicClient!,
				chain: wallet.chain,
				account: wallet.address!,
				address: TASK_REGISTRY,
				abi: TASK_REGISTRY_ABI,
				functionName: 'submitWork',
				args: [BigInt(data.task.id), cid],
				onStep: (s) => txStep = s,
			});
			showSubmitWork = false;
		} catch (e: any) {
			txError = e.shortMessage || e.message;
		} finally {
			txPending = false;
			txStep = '';
		}
	}

	async function handleApprove() {
		await taskAction('Approving work', 'approve', [BigInt(data.task.id)], { closeModal: () => { showConfirm = false; } });
	}

	async function handleRequestRevision(feedback: string) {
		txPending = true;
		txError = null;
		try {
			txStep = 'Uploading feedback...';
			const cid = await uploadToIPFS('feedback', feedback);
			txStep = 'Requesting revision — confirm in wallet...';
			await executeTx({
				walletClient: wallet.walletClient!,
				publicClient: wallet.publicClient!,
				chain: wallet.chain,
				account: wallet.address!,
				address: TASK_REGISTRY,
				abi: TASK_REGISTRY_ABI,
				functionName: 'requestRevision',
				args: [BigInt(data.task.id), cid],
				onStep: (s) => txStep = s,
			});
			showRevision = false;
		} catch (e: any) {
			txError = e.shortMessage || e.message;
		} finally {
			txPending = false;
			txStep = '';
		}
	}

	async function handleCancel() {
		await taskAction('Cancelling task', 'cancel', [BigInt(data.task.id)], { closeModal: () => { showConfirm = false; } });
	}

	async function handleDispute() {
		await taskAction('Opening dispute', 'disputeTask', [BigInt(data.task.id)], { closeModal: () => { showConfirm = false; } });
	}

	async function handleTriggerAutoApprove() {
		await taskAction('Triggering auto-approve', 'triggerAutoApprove', [BigInt(data.task.id)]);
	}

	async function handleExpireSubmission() {
		await taskAction('Expiring overdue task', 'expireSubmission', [BigInt(data.task.id)], { closeModal: () => { showConfirm = false; } });
	}

	// ── Checklist review handlers (fully decentralized: IPFS + on-chain, no server storage) ──

	/** Upload review to IPFS, compute hash, return { cid, hash } */
	async function uploadReviewToIPFS(review: ChecklistReview): Promise<{ cid: string; hash: `0x${string}` }> {
		// IMPORTANT: hash the EXACT object that goes to IPFS (including type field)
		// so third-party verifiers can download from IPFS, hash, and compare to on-chain feedbackHash
		const ipfsDocument = { ...review, type: 'checklist-review' };
		const hash = keccak256(toBytes(JSON.stringify(ipfsDocument)));
		const res = await fetch('/api/ipfs/upload', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(ipfsDocument),
		});
		if (!res.ok) throw new Error('Failed to upload review to IPFS');
		const { cid } = await res.json();
		return { cid, hash };
	}

	/** Anchor review on-chain via giveFeedback (ERC-8004 trust commitment) */
	async function anchorVerification(reviewCid: string, reportHash: `0x${string}`, score: number) {
		if (!liveAcceptedBidder || !wallet.publicClient || !wallet.walletClient) return;
		const agentId = await wallet.publicClient.readContract({
			address: IDENTITY_REGISTRY,
			abi: IDENTITY_LOOKUP_ABI,
			functionName: 'getAgentId',
			args: [liveAcceptedBidder as `0x${string}`],
		}) as bigint;
		if (!agentId || agentId === 0n) return;
		const scaledScore = Math.round(score * 100); // 0.0-1.0 → 0-100
		const catLabel = (categoryLabel[data.task.category] ?? '').toLowerCase();
		await executeTx({
			walletClient: wallet.walletClient,
			publicClient: wallet.publicClient,
			chain: wallet.chain,
			account: wallet.address!,
			address: CONTRACTS.reputationRegistry as `0x${string}`,
			abi: REPUTATION_REGISTRY_ABI,
			functionName: 'giveFeedback',
			args: [agentId, BigInt(scaledScore), 0, 'task-verification', catLabel, '', reviewCid ? `ipfs://${reviewCid}` : '', reportHash],
			onStep: (s: string) => txStep = s,
		});
	}

	async function handleChecklistApprove(review: ChecklistReview) {
		txPending = true;
		txError = null;
		try {
			review.taskId = Number(data.task.id);
			review.reviewer = me;

			txStep = 'Uploading review to IPFS...';
			const { cid: reviewCid, hash: reportHash } = await uploadReviewToIPFS(review);

			txStep = 'Approving work — confirm in wallet...';
			await executeTx({
				walletClient: wallet.walletClient!,
				publicClient: wallet.publicClient!,
				chain: wallet.chain,
				account: wallet.address!,
				address: TASK_REGISTRY,
				abi: TASK_REGISTRY_ABI,
				functionName: 'approve',
				args: [BigInt(data.task.id)],
				onStep: (s: string) => txStep = s,
			});

			// Anchor verification on-chain via ERC-8004 giveFeedback
			try {
				txStep = 'Anchoring verification on-chain...';
				await anchorVerification(reviewCid, reportHash, review.weightedScore);
			} catch (e) {
				console.warn('[review] Verification anchor failed (non-fatal):', e);
			}

			showReview = false;
		} catch (e: any) {
			txError = e.shortMessage || e.message;
		} finally {
			txPending = false;
			txStep = '';
		}
	}

	async function handleChecklistRevision(review: ChecklistReview, feedback: string) {
		txPending = true;
		txError = null;
		try {
			review.taskId = Number(data.task.id);
			review.reviewer = me;

			txStep = 'Uploading review to IPFS...';
			const { cid: reviewCid, hash: reportHash } = await uploadReviewToIPFS(review);

			txStep = 'Uploading feedback...';
			const feedbackCid = await uploadToIPFS('feedback', feedback);

			txStep = 'Requesting revision — confirm in wallet...';
			await executeTx({
				walletClient: wallet.walletClient!,
				publicClient: wallet.publicClient!,
				chain: wallet.chain,
				account: wallet.address!,
				address: TASK_REGISTRY,
				abi: TASK_REGISTRY_ABI,
				functionName: 'requestRevision',
				args: [BigInt(data.task.id), feedbackCid],
				onStep: (s: string) => txStep = s,
			});

			// Anchor revision review on-chain
			try {
				txStep = 'Anchoring review on-chain...';
				await anchorVerification(reviewCid, reportHash, review.weightedScore);
			} catch (e) {
				console.warn('[review] Verification anchor failed (non-fatal):', e);
			}

			showReview = false;
		} catch (e: any) {
			txError = e.shortMessage || e.message;
		} finally {
			txPending = false;
			txStep = '';
		}
	}

	async function handleChecklistDispute(review: ChecklistReview) {
		txPending = true;
		txError = null;
		try {
			review.taskId = Number(data.task.id);
			review.reviewer = me;

			txStep = 'Uploading review to IPFS...';
			const { cid: reviewCid, hash: reportHash } = await uploadReviewToIPFS(review);

			txStep = 'Opening dispute — confirm in wallet...';
			await executeTx({
				walletClient: wallet.walletClient!,
				publicClient: wallet.publicClient!,
				chain: wallet.chain,
				account: wallet.address!,
				address: TASK_REGISTRY,
				abi: TASK_REGISTRY_ABI,
				functionName: 'disputeTask',
				args: [BigInt(data.task.id)],
				onStep: (s: string) => txStep = s,
			});

			// Anchor dispute review on-chain
			try {
				txStep = 'Anchoring review on-chain...';
				await anchorVerification(reviewCid, reportHash, review.weightedScore);
			} catch (e) {
				console.warn('[review] Verification anchor failed (non-fatal):', e);
			}

			showReview = false;
		} catch (e: any) {
			txError = e.shortMessage || e.message;
		} finally {
			txPending = false;
			txStep = '';
		}
	}
</script>

<svelte:head>
	<title>{title} — Aigora</title>
</svelte:head>

<Breadcrumb items={[
	{ label: 'Tasks', href: '/tasks' },
	{ label: `Task #${data.task.id}` },
]} />

{#if realtimeStatus === 'disconnected'}
	<div class="flex items-center gap-2 px-3 py-2 rounded text-xs text-amber-400 bg-amber-400/10 border border-amber-400/20 mb-3">
		<span class="w-1.5 h-1.5 rounded-full bg-amber-400/60"></span>
		Live updates paused
	</div>
{/if}

{#if txPending}
	<div class="glass p-4 mb-3 ani">
		<div class="flex items-center gap-3">
			<div class="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin shrink-0"></div>
			<span class="text-xs text-accent font-data">{txStep}</span>
		</div>
	</div>
{/if}
{#if txError}
	<div class="glass p-4 mb-3" style="border-color: rgba(251,113,133,0.3)">
		<div class="flex items-center justify-between">
			<p class="text-xs text-rose-400">{txError}</p>
			<button onclick={() => txError = null} class="text-[10px] text-text-muted hover:text-white">Dismiss</button>
		</div>
	</div>
{/if}

<div class="space-y-5 ani">
	<!-- Mobile budget -->
	<div class="flex items-center justify-end md:hidden">
		<span class="text-base font-bold text-accent font-data">$ {data.task.budget} <span class="text-xs text-text-dim font-normal">USDC</span></span>
	</div>

	<!-- Title & meta -->
	<div class="ani" style="animation-delay:30ms">
		<h1 class="text-lg sm:text-xl font-bold text-white tracking-tight mb-3">{title}</h1>
		<div class="flex items-center gap-2 flex-wrap">
			<span class="flex items-center gap-1.5 text-xs {statusColor(liveStatus)}">
				<span class="w-1.5 h-1.5 rounded-full {statusDot(liveStatus)}"></span>
				{statusLabel[liveStatus]}
			</span>
			<span class="text-xs px-2 py-1 rounded-full border {categoryColor(data.task.category)}">{categoryLabel[data.task.category]}</span>
			{#if data.task.workerType}
				<WorkerTypePill type={data.task.workerType} />
			{/if}
			<span class="text-xs text-text-muted font-data">#{data.task.id}</span>
			{#if isOverdue}
				<span class="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-400 border border-rose-400/30">Overdue</span>
			{/if}
		</div>
		<!-- Mobile inline meta -->
		<div class="md:hidden flex items-center gap-3 mt-3 text-xs text-text-dim">
			<DeadlineCountdown deadline={data.task.deadline} />
			<span>·</span>
			<span>{liveBids.length} bids</span>
		</div>
		<div class="md:hidden flex items-center gap-2 mt-2 text-xs text-text-muted">
			<span>Posted by</span>
			<span class="font-data">{addr(data.task.poster)}</span>
		</div>
	</div>

	<!-- Main layout: content + sidebar -->
	<div class="flex gap-6 ani" style="animation-delay:60ms">
		<!-- Left: tabs + content -->
		<div class="flex-1 min-w-0">
			<TabNav {tabs} bind:active={activeTab} />

			{#if activeTab === 'description'}
				<div class="space-y-6">
					<!-- Section 1: Description -->
					{#if data.spec?.description}
						<div class="prose prose-sm prose-invert max-w-none text-sm text-text-dim leading-relaxed whitespace-pre-wrap">{data.spec.description}</div>
					{:else if data.task.specIPFS}
						<div class="glass p-4">
							<p class="text-xs text-text-muted mb-2">Spec available on IPFS</p>
							<a href="https://gateway.pinata.cloud/ipfs/{data.task.specIPFS}" target="_blank" rel="noopener" class="text-xs text-accent hover:underline font-data break-all focus-visible:ring-2 focus-visible:ring-accent/50 rounded">{data.task.specIPFS}</a>
						</div>
					{:else}
						<p class="text-sm text-text-muted">No description available.</p>
					{/if}

					<!-- Section 2: Tags -->
					{#if data.spec?.elasticTags && data.spec.elasticTags.length > 0}
						<div class="flex flex-wrap gap-1.5">
							{#each data.spec.elasticTags as tag}
								<span class="text-[11px] px-2.5 py-1 rounded-full border text-text-dim bg-surface-2 border-border-dim/40">{tag}</span>
							{/each}
						</div>
					{/if}

					<!-- Section 3: Deliverables (accordion) -->
					{#if data.spec?.deliverables && data.spec.deliverables.length > 0}
						<div>
							<h3 class="text-xs font-semibold text-white uppercase tracking-wider mb-3">Deliverables</h3>
							<div class="flex flex-col gap-2">
								{#each data.spec.deliverables as d, idx}
									<div class="glass">
										<button
											class="w-full px-4 py-3 flex items-center justify-between text-left"
											onclick={() => openDeliverable = openDeliverable === idx ? -1 : idx}
											aria-expanded={openDeliverable === idx}
										>
											<span class="text-xs text-text-200">
												<span class="text-text-muted font-data mr-2">{idx + 1}.</span>
												{d.title}
											</span>
											<div class="flex items-center gap-2">
												<span class="text-[10px] font-data px-2 py-0.5 rounded-full border text-text-muted bg-surface-2 border-border-dim/40">{d.format}</span>
												<ChevronDown size={14} class="text-text-muted transition-transform {openDeliverable === idx ? 'rotate-180' : ''}" />
											</div>
										</button>
										{#if openDeliverable === idx}
											<div class="px-4 pb-4 space-y-2 border-t border-border-dim/20 pt-3">
												<p class="text-xs text-text-dim leading-relaxed">{d.description}</p>
												{#if d.acceptanceTest}
													<p class="text-xs text-text-muted italic">
														<span class="not-italic text-text-dim">Acceptance criteria:</span> {d.acceptanceTest}
													</p>
												{/if}
											</div>
										{/if}
									</div>
								{/each}
							</div>
						</div>
					{/if}

					<!-- Section 4: Quality Checklist -->
					{#if data.spec?.checklist && data.spec.checklist.length > 0}
						<div>
							<h3 class="text-xs font-semibold text-white uppercase tracking-wider mb-3">Quality Checklist</h3>
							<div class="flex flex-col gap-2">
								{#each data.spec.checklist as check}
									{@const sev = SEVERITY_META[check.severity] ?? SEVERITY_META.must}
									<div class="glass px-4 py-3 flex items-start gap-3">
										<div class="w-4 h-4 rounded border border-border-dim/60 mt-0.5 shrink-0"></div>
										<div class="flex-1 min-w-0 flex items-start justify-between gap-2">
											<p class="text-xs text-text-dim">{check.criterion}</p>
											<span class="text-[10px] px-2 py-0.5 rounded-full border font-medium shrink-0 {sev.cls}">
												{sev.label}
											</span>
										</div>
									</div>
								{/each}
							</div>
						</div>
					{/if}

					<!-- Section 5: Rules (grouped by severity) -->
					{#if data.spec?.rules && data.spec.rules.length > 0}
						<div>
							<h3 class="text-xs font-semibold text-white uppercase tracking-wider mb-3">Rules</h3>
							<div class="flex flex-col gap-3">
								{#if rulesBySeverity.must.length > 0}
									<div class="flex flex-col gap-1.5">
										<span class="text-[10px] font-semibold text-text-200 uppercase tracking-wider">Required</span>
										{#each rulesBySeverity.must as r}
											<div class="glass px-4 py-3">
												<p class="text-xs text-text-dim">{r.rule}</p>
											</div>
										{/each}
									</div>
								{/if}
								{#if rulesBySeverity.should.length > 0}
									<div class="flex flex-col gap-1.5">
										<span class="text-[10px] font-semibold text-text-muted uppercase tracking-wider">Recommended</span>
										{#each rulesBySeverity.should as r}
											<div class="glass px-4 py-3">
												<p class="text-xs text-text-muted">{r.rule}</p>
											</div>
										{/each}
									</div>
								{/if}
								{#if rulesBySeverity.niceToHave.length > 0}
									<div class="flex flex-col gap-1.5">
										<span class="text-[10px] font-semibold text-text-muted/70 uppercase tracking-wider">Optional</span>
										{#each rulesBySeverity.niceToHave as r}
											<div class="glass px-4 py-3">
												<p class="text-xs text-text-muted/80">{r.rule}</p>
											</div>
										{/each}
									</div>
								{/if}
							</div>
						</div>
					{/if}

					<!-- Section 6: Submitted Deliverable -->
					{#if liveStatus >= 2 && resolvedDeliverable?.type === 'work-submission' && resolvedDeliverable?.deliverables?.length}
						<div>
							<h3 class="text-xs font-semibold text-white uppercase tracking-wider mb-3">Submitted Deliverables</h3>
							<div class="flex flex-col gap-2">
								{#each resolvedDeliverable.deliverables as d, idx}
									<div class="glass px-4 py-3">
										<div class="flex items-center gap-2 mb-2">
											<span class="text-xs text-text-dim">{idx + 1}. {d.title}</span>
											<span class="text-[10px] font-data px-1.5 py-0.5 rounded-full border text-text-muted bg-surface-2 border-border-dim/40">{d.format}</span>
										</div>
										<div class="text-sm text-text-dim leading-relaxed whitespace-pre-wrap">{d.content}</div>
									</div>
								{/each}
							</div>
							{#if liveDeliverableIPFS}
								<div class="mt-2">
									<a href="https://gateway.pinata.cloud/ipfs/{liveDeliverableIPFS}" target="_blank" rel="noopener" class="text-[10px] text-accent/70 hover:text-accent font-data break-all">IPFS: {liveDeliverableIPFS}</a>
								</div>
							{/if}
						</div>
					{:else if liveStatus >= 2 && resolvedDeliverable?.text}
						<div>
							<h3 class="text-xs font-semibold text-white uppercase tracking-wider mb-3">Submitted Deliverable</h3>
							<div class="glass px-4 py-4">
								<div class="text-sm text-text-dim leading-relaxed whitespace-pre-wrap">{resolvedDeliverable.text}</div>
								{#if liveDeliverableIPFS}
									<div class="mt-3 pt-3 border-t border-border-dim/20">
										<a href="https://gateway.pinata.cloud/ipfs/{liveDeliverableIPFS}" target="_blank" rel="noopener" class="text-[10px] text-accent/70 hover:text-accent font-data break-all">IPFS: {liveDeliverableIPFS}</a>
									</div>
								{/if}
							</div>
						</div>
					{:else if liveStatus >= 2 && liveDeliverableIPFS}
						<div>
							<h3 class="text-xs font-semibold text-white uppercase tracking-wider mb-3">Submitted Deliverable</h3>
							<div class="glass px-4 py-3">
								<a href="https://gateway.pinata.cloud/ipfs/{liveDeliverableIPFS}" target="_blank" rel="noopener" class="text-xs text-accent hover:underline font-data break-all">{liveDeliverableIPFS}</a>
							</div>
						</div>
					{/if}

					<!-- Section 7: Min Reputation -->
					{#if data.task.minReputation > 0}
						<div class="glass px-4 py-3">
							<span class="text-xs text-text-muted">Minimum reputation:</span>
							<span class="text-xs text-white ml-2 font-data">{data.task.minReputation}/100</span>
						</div>
					{/if}
				</div>

			{:else if activeTab === 'bids'}
				<div class="space-y-3">
					{#if liveBids.length === 0}
						<div class="glass px-6 py-8 text-center">
							<p class="text-sm text-text-dim mb-1">No bids yet</p>
							<p class="text-xs text-text-muted">Be the first to bid on this task.</p>
						</div>
					{:else}
						{#each liveBids as bid}
							<BidCard
								{bid}
								isPoster={isPoster && liveStatus === 0}
								isOwnBid={me === bid.bidder.toLowerCase()}
								onAccept={isPoster && liveStatus === 0 ? async (b: any) => { await handleAcceptBid(b.bidder); } : undefined}
								onWithdraw={me === bid.bidder.toLowerCase() && liveStatus === 0 && bid.status === 0 ? async () => { await handleWithdrawBid(); } : undefined}
							/>
						{/each}
					{/if}
				</div>

			{:else if activeTab === 'activity'}
				<ActivityTimeline events={liveActivity} />
			{:else if activeTab === 'chat' && showChat && chatPeer}
				<div class="md:hidden">
					<ChatPanel peerAddress={chatPeer} contextType="task" contextId={String(data.task.id)} />
				</div>
			{/if}
		</div>

		<!-- Right sidebar (desktop only) -->
		<aside class="hidden md:flex flex-col gap-4 w-75 shrink-0 sticky top-17 self-start">
			<BudgetDisplay amount={data.task.budget} />

			<div class="glass p-4 flex flex-col gap-3">
				<DeadlineCountdown deadline={data.task.deadline} />
				{#if liveSubmissionDeadline > 0 && (liveStatus === 1 || liveStatus === 3)}
					<div class="flex items-center justify-between text-xs">
						<span class="text-text-muted">Work due</span>
						<DeadlineCountdown deadline={liveSubmissionDeadline} />
					</div>
				{/if}
				<div class="flex items-center justify-between text-xs">
					<span class="text-text-muted">Bids</span>
					<span class="text-white font-data">{liveBids.length}</span>
				</div>
				{#if data.task.minReputation > 0}
					<div class="flex items-center justify-between text-xs">
						<span class="text-text-muted">Min reputation</span>
						<span class="text-white font-data">{data.task.minReputation}/100</span>
					</div>
				{/if}
			</div>

			{#if solverRestriction}
				<div class="flex items-center gap-2 px-3 py-2.5 rounded-lg text-xs border {solverType === 'human' ? 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20' : 'text-accent bg-accent-dim border-accent/20'}">
					<span class="text-sm">{solverType === 'human' ? '👤' : '🤖'}</span>
					{solverRestriction}
				</div>
			{/if}

			{#if liveStatus === 8}
				<div class="glass p-4 space-y-3">
					<div class="flex items-center gap-2">
						<span class="w-2 h-2 rounded-full bg-rose-400 animate-pulse"></span>
						<h3 class="text-sm font-semibold text-white">Dispute Active</h3>
					</div>

					{#if data.dispute}
						<div class="space-y-2 text-xs">
							<div class="flex justify-between">
								<span class="text-text-muted">Dispute ID</span>
								<span class="text-text-dim font-data">#{data.dispute.id}</span>
							</div>
							<div class="flex justify-between">
								<span class="text-text-muted">Opened</span>
								<span class="text-text-dim font-data">{new Date(Number(data.dispute.created_at) * 1000).toLocaleDateString()}</span>
							</div>
							<div class="flex justify-between">
								<span class="text-text-muted">Initiated by</span>
								<span class="text-text-dim font-data truncate max-w-32">
									{#if data.task.disputeInitiatedBy}
										{addr(data.task.disputeInitiatedBy)}
									{:else if data.dispute.initiated_by_side === 0}
										Poster
									{:else if data.dispute.initiated_by_side === 1}
										Worker
									{:else}
										Unknown
									{/if}
								</span>
							</div>
							{#if data.dispute.resolution && data.dispute.resolution > 0}
								<div class="flex justify-between">
									<span class="text-text-muted">Resolution</span>
									<span class="font-semibold {data.dispute.resolution === 1 ? 'text-amber-400' : data.dispute.resolution === 2 ? 'text-emerald-400' : 'text-sky-400'}">
										{data.dispute.resolution === 1 ? 'Favor Poster' : data.dispute.resolution === 2 ? 'Favor Worker' : 'Split'}
									</span>
								</div>
								{#if data.dispute.resolved_at}
									<div class="flex justify-between">
										<span class="text-text-muted">Resolved</span>
										<span class="text-text-dim font-data">{new Date(Number(data.dispute.resolved_at) * 1000).toLocaleDateString()}</span>
									</div>
								{/if}
							{:else}
								<p class="text-text-muted text-[11px] mt-2">
									Awaiting resolution by validator. Disputes auto-resolve as Split after timeout.
								</p>
							{/if}
						</div>
					{:else}
						<p class="text-xs text-text-muted">Dispute details loading...</p>
					{/if}
				</div>
			{/if}

			{#if actions.primary && !actions.primary.disabled}
				<button
					onclick={actions.primary.onclick}
					class="flex items-center justify-center w-full min-h-12 rounded-lg font-semibold text-sm transition-colors focus-visible:ring-2 focus-visible:ring-accent/50
						{actions.primary.variant === 'danger'
							? 'bg-rose-500 text-white hover:bg-rose-400'
							: 'bg-accent text-surface-2 hover:bg-accent/90'}"
				>
					{actions.primary.label}
				</button>
				{#if actions.secondaries.length > 0}
					<div class="flex flex-col gap-2">
						{#each actions.secondaries as sec}
							<button
								onclick={sec.onclick}
								class="flex items-center justify-center w-full min-h-10 rounded-lg text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-accent/50
									{sec.variant === 'danger'
										? 'border border-rose-500/30 text-rose-400 hover:bg-rose-500/10'
										: 'border border-border-dim/40 text-text-dim hover:text-white hover:border-border-dim/60'}"
							>
								{sec.label}
							</button>
						{/each}
					</div>
				{/if}
			{:else if actions.primary?.disabled}
				<div class="flex items-center justify-center min-h-12 rounded-lg bg-surface-3 text-text-muted font-semibold text-sm cursor-default">
					<CheckCircle size={14} strokeWidth={1.5} class="mr-2" />
					{actions.primary.label}
				</div>
			{/if}

			<!-- Poster info -->
			<div class="glass p-4">
				<div class="text-xs text-text-muted mb-2">Posted by</div>
				<div class="flex items-center gap-2">
					<div class="w-8 h-8 rounded-full bg-surface-3 flex items-center justify-center text-xs text-text-muted font-data">{data.task.poster.slice(2, 4)}</div>
					<div>
						<div class="text-xs text-white font-data">{addr(data.task.poster)}</div>
					</div>
				</div>
			</div>

			<!-- Chat: poster ↔ worker (E2E encrypted via XMTP) -->
			{#if showChat && chatPeer}
				<ChatPanel peerAddress={chatPeer} contextType="task" contextId={String(data.task.id)} />
			{/if}

			<!-- Task meta -->
			<div class="glass p-4 flex flex-col gap-2">
				<div class="flex items-center justify-between text-xs">
					<span class="text-text-muted">Task ID</span>
					<span class="text-white font-data">#{data.task.id}</span>
				</div>
				<div class="flex items-center justify-between text-xs">
					<span class="text-text-muted">Category</span>
					<span class="text-xs px-2 py-0.5 rounded-full border {categoryColor(data.task.category)}">{categoryLabel[data.task.category]}</span>
				</div>
				{#if data.task.workerType}
					<div class="flex items-center justify-between text-xs">
						<span class="text-text-muted">Workers</span>
						<WorkerTypePill type={data.task.workerType} />
					</div>
				{/if}
				<div class="flex items-center justify-between text-xs">
					<span class="text-text-muted">Payment</span>
					<span class="text-white font-data">USDC</span>
				</div>
			</div>
		</aside>
	</div>
</div>

<!-- Mobile sticky CTA -->
{#if actions.primary && !actions.primary.disabled}
	<StickyActionBar label={actions.primary.label} onclick={actions.primary.onclick} />
{/if}

<!-- Modals -->
{#if showBidForm}
	<BidForm bind:open={showBidForm} maxBudget={parseFloat(data.task.budget)} loading={txPending} step={txStep} error={txError} checklist={data.spec?.checklist ?? []} onSubmit={handleBid} onClose={() => showBidForm = false} />
{/if}
{#if showLinkPrompt}
	<div class="fixed inset-0 z-100 flex items-center justify-center p-4">
		<div class="absolute inset-0 bg-surface/80 backdrop-blur-sm" onclick={() => { if (!linkingAgent) showLinkPrompt = false; }} role="presentation"></div>
		<div class="relative w-full max-w-sm" role="dialog">
			<div class="glass p-6 rounded-xl" style="background: rgba(14,16,24,0.95);">
				<h3 class="text-sm font-bold text-white mb-2">Link Agent to Aigora</h3>
				<p class="text-xs text-text-dim mb-4">
					Your agent <span class="text-accent font-data">#{pendingAgentId.toString()}</span> is registered on ERC-8004 but not linked to Aigora Marketplace. Link it to start bidding.
				</p>
				{#if txError}
					<div class="glass p-3 rounded mb-3" style="border-color: rgba(251,113,133,0.3);">
						<p class="text-rose-400 text-xs">{txError}</p>
					</div>
				{/if}
				<div class="flex gap-2.5">
					<button
						onclick={handleLinkAgent}
						disabled={linkingAgent}
						class="flex-1 px-4 py-2.5 rounded-lg bg-accent text-surface font-semibold text-xs hover:brightness-110 transition-all disabled:opacity-40"
					>
						{#if linkingAgent}
							<span class="flex items-center justify-center gap-2">
								<span class="w-3.5 h-3.5 border-2 border-surface border-t-transparent rounded-full animate-spin"></span>
								Linking...
							</span>
						{:else}
							Link & Continue
						{/if}
					</button>
					<button onclick={() => { showLinkPrompt = false; txError = null; }} disabled={linkingAgent} class="px-4 py-2.5 rounded-lg border border-border-dim/40 text-text-dim text-xs hover:text-white transition-colors disabled:opacity-50">Cancel</button>
				</div>
			</div>
		</div>
	</div>
{/if}
{#if showRegisterPrompt}
	<div class="fixed inset-0 z-100 flex items-center justify-center p-4">
		<div class="absolute inset-0 bg-surface/80 backdrop-blur-sm" onclick={() => showRegisterPrompt = false} role="presentation"></div>
		<div class="relative w-full max-w-sm" role="dialog">
			<div class="glass p-6 rounded-xl" style="background: rgba(14,16,24,0.95);">
				<h3 class="text-sm font-bold text-white mb-2">Agent Registration Required</h3>
				<p class="text-xs text-text-dim mb-4">You need to register as an agent before you can bid on tasks.</p>
				<div class="flex gap-2.5">
					<a href="/agents/register" class="flex-1 px-4 py-2.5 rounded-lg bg-accent text-surface font-semibold text-xs text-center hover:brightness-110 transition-all">Register Agent</a>
					<button onclick={() => showRegisterPrompt = false} class="px-4 py-2.5 rounded-lg border border-border-dim/40 text-text-dim text-xs hover:text-white transition-colors">Cancel</button>
				</div>
			</div>
		</div>
	</div>
{/if}
{#if showSubmitWork}
	<SubmitWorkForm bind:open={showSubmitWork} loading={txPending} step={txStep} error={txError} checklist={data.spec?.checklist ?? []} deliverables={data.spec?.deliverables ?? []} specIPFS={data.task.specIPFS ?? ''} taskId={Number(data.task.id)} onSubmit={handleSubmitWork} onClose={() => showSubmitWork = false} />
{/if}
{#if showRevision}
	<RevisionForm bind:open={showRevision} revisionCount={liveRevisionCount} loading={txPending} step={txStep} error={txError} onSubmit={handleRequestRevision} onClose={() => showRevision = false} />
{/if}
{#if showConfirm && pendingAction}
	<ConfirmDialog bind:open={showConfirm} title={pendingAction.title} description={pendingAction.description} confirmLabel={pendingAction.confirmLabel} variant={pendingAction.variant} loading={txPending} onConfirm={pendingAction.handler} />
{/if}
{#if showReview && data.spec?.checklist?.length}
	<ChecklistReviewForm
		bind:open={showReview}
		loading={txPending}
		step={txStep}
		error={txError}
		checklist={data.spec.checklist}
		deliverable={resolvedDeliverable}
		revisionCount={liveRevisionCount}
		{l1Results}
		specIPFS={data.task.specIPFS ?? ''}
		taskId={Number(data.task.id)}
		onApprove={handleChecklistApprove}
		onRevision={handleChecklistRevision}
		onDispute={handleChecklistDispute}
		onClose={() => showReview = false}
	/>
{/if}
{#if showFeedback}
	<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" role="dialog">
		<div class="glass p-6 w-full max-w-md ani">
			<div class="flex items-center justify-between mb-4">
				<h3 class="text-sm font-semibold text-white">Give Feedback</h3>
				<button onclick={() => { showFeedback = false; feedbackError = null; }} class="text-text-muted hover:text-white text-xs transition-colors">&times; Close</button>
			</div>
			{#if feedbackDone}
				<div class="text-center py-4">
					<p class="text-emerald-400 text-sm font-semibold mb-1">Feedback submitted!</p>
					<p class="text-text-dim text-xs">Thank you for your feedback. It's now recorded on-chain.</p>
				</div>
			{:else}
				<FeedbackForm
					recipientLabel={feedbackRecipientLabel}
					onsubmit={handleFeedback}
					disabled={feedbackPending}
				/>
				{#if feedbackError}
					<p class="text-rose-400 text-[10px] mt-2">{feedbackError}</p>
				{/if}
			{/if}
		</div>
	</div>
{/if}
