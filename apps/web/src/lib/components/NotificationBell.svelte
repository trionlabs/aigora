<script lang="ts">
	import { Bell } from 'lucide-svelte';
	import { onMount } from 'svelte';
	import { fetchUnreadCount, subscribeToNotifications, fetchMyNotifications } from '$lib/data-client';
	import { transformNotification, type UINotification } from '$lib/transforms';
	import { addr, timeAgo } from '$lib/utils';

	let { wallet = '' }: { wallet?: string } = $props();

	let unread = $state(0);
	let items = $state<UINotification[]>([]);
	let open = $state(false);
	let loading = $state(false);

	onMount(() => {
		if (!wallet) return;

		// Initial count
		fetchUnreadCount(wallet).then(c => unread = c);

		// Realtime subscription
		const unsub = subscribeToNotifications(wallet, (n) => {
			unread += 1;
			if (open) items = [n, ...items];
		});

		return unsub;
	});

	async function toggle() {
		open = !open;
		if (open && items.length === 0) {
			loading = true;
			items = await fetchMyNotifications(wallet, { limit: 15 });
			loading = false;
		}
	}

	function close() { open = false; }
</script>

<svelte:window onclick={(e) => {
	if (open && !(e.target as HTMLElement)?.closest('[data-notif-panel]')) close();
}} />

<div class="relative" data-notif-panel>
	<button
		onclick={toggle}
		class="relative p-2 rounded-lg text-text-dim hover:text-white hover:bg-white/6 transition-colors focus-visible:ring-2 focus-visible:ring-accent/50"
		aria-label="Notifications{unread > 0 ? ` (${unread} unread)` : ''}"
	>
		<Bell size={18} strokeWidth={1.5} />
		{#if unread > 0}
			<span class="absolute -top-0.5 -right-0.5 flex items-center justify-center min-w-4 h-4 px-1 text-[9px] font-bold rounded-full bg-accent text-surface-2">
				{unread > 99 ? '99+' : unread}
			</span>
		{/if}
	</button>

	{#if open}
		<div class="absolute right-0 top-full mt-2 w-80 max-h-96 overflow-y-auto rounded-xl border border-border-dim/30 bg-surface-1 shadow-xl backdrop-blur-xl z-50">
			<!-- Header -->
			<div class="sticky top-0 flex items-center justify-between px-4 py-3 border-b border-border-dim/20 bg-surface-1/95 backdrop-blur-sm">
				<span class="text-xs font-semibold text-white">Notifications</span>
				{#if unread > 0}
					<span class="text-[10px] text-text-muted">{unread} unread</span>
				{/if}
			</div>

			{#if loading}
				<div class="px-4 py-8 text-center text-xs text-text-muted">Loading...</div>
			{:else if items.length === 0}
				<div class="px-4 py-8 text-center text-xs text-text-muted">No notifications yet</div>
			{:else}
				{#each items as n}
					<div class="px-4 py-3 border-b border-border-dim/10 hover:bg-white/3 transition-colors {n.readAt ? '' : 'bg-accent/[0.03]'}">
						<div class="flex items-start gap-2">
							{#if !n.readAt}
								<span class="w-1.5 h-1.5 rounded-full bg-accent mt-1.5 shrink-0"></span>
							{/if}
							<div class="flex-1 min-w-0">
								<p class="text-xs text-white font-medium truncate">{n.title}</p>
								{#if n.description}
									<p class="text-[11px] text-text-dim mt-0.5 line-clamp-2">{n.description}</p>
								{/if}
								<span class="text-[10px] text-text-muted mt-1 block">{timeAgo(n.createdAt)}</span>
							</div>
						</div>
					</div>
				{/each}
			{/if}
		</div>
	{/if}
</div>
