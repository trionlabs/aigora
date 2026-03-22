<script lang="ts">
	import '../app.css';
	import WalletButton from '$lib/components/WalletButton.svelte';
	import BottomSheet from '$lib/components/BottomSheet.svelte';
	import { page } from '$app/state';
	let { children } = $props();

	let moreOpen = $state(false);

	const navLinks = [
		{ href: '/', label: 'Home', icon: 'home', match: (p: string) => p === '/' },
		{ href: '/tasks', label: 'Tasks', icon: 'briefcase', match: (p: string) => p.startsWith('/tasks') },
		{ href: '/agents', label: 'Agents', icon: 'users', match: (p: string) => p.startsWith('/agents') },
		{ href: '/dashboard', label: 'Dashboard', icon: 'grid', match: (p: string) => p.startsWith('/dashboard') },
		{ href: '/humans', label: 'Humans', icon: 'person', match: (p: string) => p.startsWith('/humans') },
		{ href: '/kyc', label: 'KYC', icon: 'shield', match: (p: string) => p.startsWith('/kyc') },
		{ href: '/payments', label: 'Escrow', icon: 'dollar', match: (p: string) => p.startsWith('/payments') },
	];

	const mobileNav = navLinks.slice(0, 3);
	const moreLinks = navLinks.slice(3);

	function c(active: boolean, desktop = true) { return active ? 'white' : (desktop ? '#838dac' : '#656d88'); }
</script>

<svelte:head>
	<title>Aigora</title>
</svelte:head>

<div class="min-h-screen flex flex-col relative z-[1]">
	<!-- Header -->
	<header class="sticky top-0 z-50 flex items-center justify-between px-4 sm:px-8 h-14 backdrop-blur-xl bg-surface/70 border-b border-border-dim/30">
		<a href="/" class="text-base font-bold text-white tracking-tight hover:opacity-80 transition-opacity">Aigora</a>
		<div class="flex items-center gap-4">
			<a href="/tasks/create" class="hidden sm:flex items-center gap-1.5 text-xs font-medium text-accent hover:text-white transition-colors">
				<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><circle cx="7" cy="7" r="6" stroke="currentColor" stroke-width="1.2"/><path d="M7 4v6M4 7h6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>
				Create Task
			</a>
			<WalletButton />
		</div>
	</header>

	<div class="flex flex-1">
		<!-- Desktop Sidebar -->
		<nav class="hidden md:flex flex-col w-[200px] shrink-0 border-r border-border-dim/20 pt-4 pb-6 px-3 gap-1">
			{#each navLinks as link}
				{@const active = link.match(page.url.pathname)}
				<a href={link.href} class="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-all focus-visible:ring-2 focus-visible:ring-accent/50 {active ? 'text-white bg-white/6' : 'text-text-dim hover:text-white hover:bg-white/3'}">
					{#if link.icon === 'home'}
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 8l6-5.5L14 8" stroke={c(active)} stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M3.5 9v4.5a1 1 0 001 1h7a1 1 0 001-1V9" stroke={c(active)} stroke-width="1.2"/></svg>
					{:else if link.icon === 'grid'}
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="2" width="5" height="5" rx="1" fill={c(active)}/><rect x="9" y="2" width="5" height="5" rx="1" fill={c(active)}/><rect x="2" y="9" width="5" height="5" rx="1" fill={c(active)}/><rect x="9" y="9" width="5" height="5" rx="1" fill={c(active)}/></svg>
					{:else if link.icon === 'briefcase'}
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="5" width="12" height="8" rx="1.5" stroke={c(active)} stroke-width="1.2"/><path d="M5 5V3.5A1.5 1.5 0 016.5 2h3A1.5 1.5 0 0111 3.5V5" stroke={c(active)} stroke-width="1.2"/></svg>
					{:else if link.icon === 'users'}
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="6" cy="5" r="2.5" stroke={c(active)} stroke-width="1.2"/><path d="M1 14c0-2.76 2.24-5 5-5s5 2.24 5 5" stroke={c(active)} stroke-width="1.2"/><circle cx="11" cy="5.5" r="2" stroke={c(active)} stroke-width="1"/><path d="M12 9c2 .5 3.5 2.5 3.5 5" stroke={c(active)} stroke-width="1"/></svg>
					{:else if link.icon === 'person'}
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="5" r="2.5" stroke={c(active)} stroke-width="1.2"/><path d="M2.5 14c0-3.04 2.46-5.5 5.5-5.5s5.5 2.46 5.5 5.5" stroke={c(active)} stroke-width="1.2" stroke-linecap="round"/></svg>
					{:else if link.icon === 'shield'}
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 1.5L2.5 4v4c0 3.5 2.5 5.5 5.5 6.5 3-1 5.5-3 5.5-6.5V4L8 1.5z" stroke={c(active)} stroke-width="1.2" stroke-linejoin="round"/><path d="M6 8l1.5 1.5L10 6" stroke={c(active)} stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
					{:else}
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6" stroke={c(active)} stroke-width="1.2"/><path d="M8 4v4l2.5 2.5" stroke={c(active)} stroke-width="1.2" stroke-linecap="round"/></svg>
					{/if}
					{link.label}
				</a>
			{/each}
			<div class="mt-auto pt-4 border-t border-border-dim/20 flex flex-col gap-1">
				<a href="https://github.com/yamancan/aigora" target="_blank" class="flex items-center gap-2.5 px-3 py-2 rounded text-xs text-text-muted hover:text-text-dim transition-colors">
					<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>
					Source
				</a>
				<span class="px-3 text-[11px] text-text-muted">v0.1 · celo sepolia</span>
			</div>
		</nav>

		<!-- Mobile bottom nav: 4 items -->
		<nav class="md:hidden fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around min-h-14 bg-surface/90 backdrop-blur-xl border-t border-border-dim/30 pb-[env(safe-area-inset-bottom)]">
			{#each mobileNav as link}
				{@const active = link.match(page.url.pathname)}
				<a href={link.href} class="flex flex-col items-center justify-center gap-0.5 min-w-12 min-h-12 text-xs transition-colors {active ? 'text-white' : 'text-text-muted'}">
					{#if link.icon === 'home'}
						<svg width="20" height="20" viewBox="0 0 16 16" fill="none"><path d="M2 8l6-5.5L14 8" stroke={c(active, false)} stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M3.5 9v4.5a1 1 0 001 1h7a1 1 0 001-1V9" stroke={c(active, false)} stroke-width="1.2"/></svg>
					{:else if link.icon === 'briefcase'}
						<svg width="20" height="20" viewBox="0 0 16 16" fill="none"><rect x="2" y="5" width="12" height="8" rx="1.5" stroke={c(active, false)} stroke-width="1.2"/><path d="M5 5V3.5A1.5 1.5 0 016.5 2h3A1.5 1.5 0 0111 3.5V5" stroke={c(active, false)} stroke-width="1.2"/></svg>
					{:else if link.icon === 'users'}
						<svg width="20" height="20" viewBox="0 0 16 16" fill="none"><circle cx="6" cy="5" r="2.5" stroke={c(active, false)} stroke-width="1.2"/><path d="M1 14c0-2.76 2.24-5 5-5s5 2.24 5 5" stroke={c(active, false)} stroke-width="1.2"/><circle cx="11" cy="5.5" r="2" stroke={c(active, false)} stroke-width="1"/><path d="M12 9c2 .5 3.5 2.5 3.5 5" stroke={c(active, false)} stroke-width="1"/></svg>
					{/if}
					{link.label}
				</a>
			{/each}
			{#each [moreLinks.some(l => l.match(page.url.pathname))] as moreActive}
				<button onclick={() => moreOpen = true} class="flex flex-col items-center justify-center gap-0.5 min-w-12 min-h-12 text-xs transition-colors {moreActive ? 'text-white' : 'text-text-muted'}">
					<svg width="20" height="20" viewBox="0 0 16 16" fill="none">
						<circle cx="4" cy="8" r="1.2" fill={c(moreActive, false)}/>
						<circle cx="8" cy="8" r="1.2" fill={c(moreActive, false)}/>
						<circle cx="12" cy="8" r="1.2" fill={c(moreActive, false)}/>
					</svg>
					More
				</button>
			{/each}
		</nav>

		<main class="flex-1 px-4 sm:px-6 py-5 sm:py-6 pb-20 md:pb-6 max-w-[1100px]">
			{@render children()}
		</main>
	</div>
</div>

<BottomSheet bind:open={moreOpen} title="More">
	<div class="flex flex-col gap-1">
		{#each moreLinks as link}
			{@const active = link.match(page.url.pathname)}
			<a href={link.href} onclick={() => moreOpen = false} class="flex items-center gap-3 px-4 py-3.5 rounded-lg text-sm transition-all min-h-11 {active ? 'text-white bg-white/6' : 'text-text-dim hover:text-white hover:bg-white/3'}">
				{#if link.icon === 'grid'}
					<svg width="18" height="18" viewBox="0 0 16 16" fill="none"><rect x="2" y="2" width="5" height="5" rx="1" fill={c(active)}/><rect x="9" y="2" width="5" height="5" rx="1" fill={c(active)}/><rect x="2" y="9" width="5" height="5" rx="1" fill={c(active)}/><rect x="9" y="9" width="5" height="5" rx="1" fill={c(active)}/></svg>
				{:else if link.icon === 'person'}
					<svg width="18" height="18" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="5" r="2.5" stroke={c(active)} stroke-width="1.2"/><path d="M2.5 14c0-3.04 2.46-5.5 5.5-5.5s5.5 2.46 5.5 5.5" stroke={c(active)} stroke-width="1.2" stroke-linecap="round"/></svg>
				{:else if link.icon === 'shield'}
					<svg width="18" height="18" viewBox="0 0 16 16" fill="none"><path d="M8 1.5L2.5 4v4c0 3.5 2.5 5.5 5.5 6.5 3-1 5.5-3 5.5-6.5V4L8 1.5z" stroke={c(active)} stroke-width="1.2" stroke-linejoin="round"/><path d="M6 8l1.5 1.5L10 6" stroke={c(active)} stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
				{:else}
					<svg width="18" height="18" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6" stroke={c(active)} stroke-width="1.2"/><path d="M8 4v4l2.5 2.5" stroke={c(active)} stroke-width="1.2" stroke-linecap="round"/></svg>
				{/if}
				{link.label}
			</a>
		{/each}
		<a href="/tasks/create" onclick={() => moreOpen = false} class="flex items-center gap-3 px-4 py-3.5 rounded-lg text-sm text-accent hover:bg-accent-dim transition-all min-h-11 mt-2 border-t border-border-dim/20 pt-4">
			<svg width="18" height="18" viewBox="0 0 14 14" fill="none"><circle cx="7" cy="7" r="6" stroke="currentColor" stroke-width="1.2"/><path d="M7 4v6M4 7h6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>
			Create Task
		</a>
	</div>
</BottomSheet>
