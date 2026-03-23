<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { browser } from '$app/environment';
	import { wallet } from '$lib/wallet.svelte';
	import { EXPLORER_URL } from '$lib/network';
	import { xmtp } from '$lib/xmtp.svelte';
	import { addr, timeAgo } from '$lib/utils';
	import { MessageSquare, Send, Loader2, ArrowUpRight, CheckCircle, ExternalLink } from 'lucide-svelte';
	import type { Hex } from 'viem';

	let {
		peerAddress,
		contextType = 'task',
		contextId = '',
	}: {
		peerAddress: Hex;
		contextType?: 'task' | 'service';
		contextId?: string;
	} = $props();

	// State
	let messages = $state<any[]>([]);
	let input = $state('');
	let conversation = $state<any>(null);
	let status = $state<'idle' | 'initializing' | 'ready' | 'error'>('idle');
	let errorMsg = $state('');
	let sending = $state(false);
	let chatEl: HTMLElement | undefined = $state();

	let isMe = $derived((senderAddress: string) =>
		senderAddress?.toLowerCase() === wallet.address?.toLowerCase()
	);

	// Initialize XMTP + conversation
	async function initChat() {
		if (!browser || !wallet.isConnected || !wallet.address) return;

		status = 'initializing';

		try {
			// Init XMTP client if not ready
			if (!xmtp.ready) {
				const provider = (window as any).ethereum;
				if (!provider) throw new Error('No wallet provider');

				await xmtp.init(wallet.address as Hex, async (msg: string) => {
					const sig = await provider.request({
						method: 'personal_sign',
						params: [msg, wallet.address],
					});
					return sig as Hex;
				});
			}

			if (!xmtp.ready) throw new Error(xmtp.error || 'XMTP init failed');

			// Check if peer can receive messages
			const reachable = await xmtp.canMessage(peerAddress);
			if (!reachable) {
				errorMsg = 'This user has not enabled messaging yet';
				status = 'error';
				return;
			}

			// Create/get DM
			conversation = await xmtp.createDm(peerAddress);
			if (!conversation) throw new Error(xmtp.error || 'Failed to create conversation');

			// Load history
			messages = await xmtp.getMessages(conversation);
			status = 'ready';
			scrollToBottom();
		} catch (e: any) {
			errorMsg = e.message || 'Chat initialization failed';
			status = 'error';
			console.error('[chat] init error:', e);
		}
	}

	async function send() {
		if (!input.trim() || !conversation || sending) return;

		const text = input.trim();
		input = '';
		sending = true;

		const ok = await xmtp.sendText(conversation, text);
		if (ok) {
			// Refresh messages
			messages = await xmtp.getMessages(conversation);
			scrollToBottom();
		}

		sending = false;
	}

	function scrollToBottom() {
		requestAnimationFrame(() => {
			if (chatEl) chatEl.scrollTop = chatEl.scrollHeight;
		});
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' && !e.shiftKey) {
			e.preventDefault();
			send();
		}
	}

	// Stream new messages
	let stopStream: (() => void) | null = null;

	$effect(() => {
		if (status === 'ready' && conversation) {
			stopStream = xmtp.streamMessages((msg: any) => {
				// Only add if for this conversation and not already present (dedup)
				if (msg.conversationId === conversation?.id && !messages.some((m: any) => m.id === msg.id)) {
					messages = [...messages, msg];
					scrollToBottom();
				}
			});
		}
		return () => { stopStream?.(); };
	});
</script>

<div class="glass flex flex-col h-80 max-h-96">
	<!-- Header -->
	<div class="flex items-center gap-2 px-4 py-2.5 border-b border-border-dim/20">
		<MessageSquare size={14} class="text-text-muted" />
		<span class="text-xs font-medium text-text-dim">Chat with {addr(peerAddress)}</span>
		{#if status === 'ready'}
			<span class="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
		{/if}
	</div>

	<!-- Messages area -->
	<div class="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-2" bind:this={chatEl}>
		{#if status === 'idle'}
			<div class="flex-1 flex items-center justify-center">
				<button
					onclick={initChat}
					disabled={!wallet.isConnected}
					class="px-4 py-2 rounded-lg text-xs font-medium border border-accent/30 text-accent hover:bg-accent-dim transition-colors disabled:opacity-40"
				>
					{wallet.isConnected ? 'Start Chat' : 'Connect wallet to chat'}
				</button>
			</div>
		{:else if status === 'initializing'}
			<div class="flex-1 flex items-center justify-center gap-2 text-text-muted text-xs">
				<Loader2 size={14} class="animate-spin" />
				Setting up encrypted messaging...
			</div>
		{:else if status === 'error'}
			<div class="flex-1 flex flex-col items-center justify-center gap-2">
				<p class="text-xs text-rose-400">{errorMsg}</p>
				<button
					onclick={initChat}
					class="text-[11px] text-text-dim hover:text-white transition-colors"
				>Try again</button>
			</div>
		{:else}
			{#if messages.length === 0}
				<div class="flex-1 flex items-center justify-center">
					<p class="text-xs text-text-muted">No messages yet. Say hello!</p>
				</div>
			{:else}
				{#each messages as msg}
					{@const mine = msg.senderInboxId === xmtp.client?.inboxId}
					<div class="flex {mine ? 'justify-end' : 'justify-start'}">
						<div class="max-w-[75%] px-3 py-2 rounded-xl text-xs {mine
							? 'bg-accent/15 text-white rounded-br-sm'
							: 'bg-surface-3 text-text-dim rounded-bl-sm'}">
							{#if msg.content?.transactionReference}
								<div class="flex items-center gap-2 py-1">
									<ArrowUpRight size={12} class="text-emerald-400 shrink-0" />
									<div class="flex-1 min-w-0">
										<p class="text-[10px] text-text-muted">Transaction</p>
										<a
											href="{EXPLORER_URL}/tx/{msg.content.transactionReference.transactionHash}"
											target="_blank"
											rel="noopener noreferrer"
											class="text-[10px] text-accent font-data truncate block hover:underline"
										>
											{msg.content.transactionReference.transactionHash.slice(0, 10)}...{msg.content.transactionReference.transactionHash.slice(-8)}
											<ExternalLink size={9} class="inline ml-0.5" />
										</a>
									</div>
									<CheckCircle size={12} class="text-emerald-400 shrink-0" />
								</div>
							{:else if msg.content?.text}
								<p>{msg.content.text}</p>
							{:else if typeof msg.content === 'string'}
								<p>{msg.content}</p>
							{:else}
								<p class="italic text-text-muted">[unsupported content]</p>
							{/if}
							<span class="block text-[9px] text-text-muted mt-1 {mine ? 'text-right' : ''}">
								{msg.sentAtNs ? timeAgo(Number(msg.sentAtNs / 1000000n)) : ''}
							</span>
						</div>
					</div>
				{/each}
			{/if}
		{/if}
	</div>

	<!-- Input -->
	{#if status === 'ready'}
		<div class="border-t border-border-dim/20 px-3 py-2 flex items-center gap-2">
			<input
				type="text"
				bind:value={input}
				onkeydown={handleKeydown}
				placeholder="Type a message..."
				class="flex-1 bg-transparent text-xs text-text placeholder:text-text-muted/50 outline-none"
			/>
			<button
				onclick={send}
				disabled={!input.trim() || sending}
				class="p-1.5 rounded-lg text-accent hover:bg-accent-dim transition-colors disabled:opacity-30"
			>
				{#if sending}
					<Loader2 size={14} class="animate-spin" />
				{:else}
					<Send size={14} />
				{/if}
			</button>
		</div>
	{/if}
</div>
