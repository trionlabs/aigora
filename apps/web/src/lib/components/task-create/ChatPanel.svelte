<script lang="ts">
	import type { ChatMessage } from '@aigora/types';
	import { MAX_WIZARD_MESSAGES } from '$lib/constants';
	import { tick } from 'svelte';

	let {
		messages = $bindable([]),
		streaming = $bindable(false),
		onSend,
		compact = false,
		placeholder = 'Type a message...',
		walletConnected = false,
		disabled = false,
	}: {
		messages: ChatMessage[];
		streaming: boolean;
		onSend: (text: string) => void;
		compact: boolean;
		placeholder: string;
		walletConnected: boolean;
		disabled: boolean;
	} = $props();

	let input = $state('');
	let scrollRef: HTMLDivElement | undefined = $state();
	let userMsgCount = $derived(messages.filter(m => m.role === 'user').length);
	let atLimit = $derived(userMsgCount >= MAX_WIZARD_MESSAGES);
	let remainingMessages = $derived(MAX_WIZARD_MESSAGES - userMsgCount);

	$effect(() => {
		// scroll to bottom whenever messages change
		if (messages.length && scrollRef) {
			tick().then(() => { scrollRef?.scrollTo({ top: scrollRef.scrollHeight, behavior: 'smooth' }); });
		}
	});

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' && !e.shiftKey) {
			e.preventDefault();
			send();
		}
	}

	let inputDisabled = $derived(streaming || atLimit || !walletConnected || disabled);

	function send() {
		const text = input.trim();
		if (!text || inputDisabled) return;
		input = '';
		onSend(text);
	}
</script>

<div class="glass flex flex-col {compact ? 'h-64' : 'h-96'} ani">
	<!-- Messages -->
	<div bind:this={scrollRef} class="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
		{#each messages as msg (msg.id)}
			<div class="flex {msg.role === 'user' ? 'justify-end' : 'justify-start'}">
				<div class="max-w-[80%] px-3 py-2 rounded text-xs leading-relaxed whitespace-pre-wrap {msg.role === 'user'
					? 'bg-accent-dim border border-accent/20 text-text-200'
					: 'bg-surface-2 border border-border-dim/30 text-text-dim'}">
					{msg.content}
				</div>
			</div>
		{/each}

		{#if streaming}
			<div class="flex justify-start">
				<div class="flex items-center gap-2 px-3 py-2 bg-surface-2 border border-border-dim/30 rounded text-xs text-text-muted">
					<div class="w-1.5 h-1.5 rounded-full bg-accent dot-live"></div>
					Generating...
				</div>
			</div>
		{/if}

		{#if messages.length === 0 && !streaming}
			<div class="flex-1 flex items-center justify-center text-text-muted text-xs">
				Start a conversation to refine your task spec.
			</div>
		{/if}
	</div>

	<!-- Input -->
	<div class="border-t border-border-dim/30 p-3 flex flex-col gap-1.5">
		<div class="flex gap-2">
			<textarea
				bind:value={input}
				onkeydown={handleKeydown}
				placeholder={!walletConnected ? 'Connect wallet to chat...' : atLimit ? 'Message limit reached' : placeholder}
				rows={1}
				disabled={inputDisabled}
				class="flex-1 bg-surface-2 border rounded px-3 py-2 text-xs text-text focus:outline-none transition-colors resize-none disabled:opacity-50 {atLimit ? 'border-amber-400/30 placeholder:text-amber-400/60' : 'border-border-dim/40 placeholder:text-text-muted/50 focus:border-accent/40'}"
			></textarea>
			<button
				onclick={send}
				disabled={!input.trim() || inputDisabled}
				class="px-3 py-2 rounded bg-accent text-surface text-xs font-semibold hover:brightness-110 transition-all disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
			>
				Send
			</button>
		</div>
		{#if walletConnected && messages.length > 0}
			<div class="text-[10px] font-data text-right {atLimit ? 'text-amber-400/70' : 'text-text-muted/60'}">
				{userMsgCount}/{MAX_WIZARD_MESSAGES} messages
			</div>
		{/if}
	</div>
</div>
