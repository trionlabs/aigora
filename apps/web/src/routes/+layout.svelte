<script lang="ts">
	import '../app.css';
	import WalletButton from '$lib/components/WalletButton.svelte';
	import { page } from '$app/state';
	let { children } = $props();

	const navLinks = [
		{ href: '/', label: 'Explore', icon: 'compass', match: (p: string) => p === '/' },
		{ href: '/tasks', label: 'Tasks', icon: 'briefcase', match: (p: string) => p.startsWith('/tasks') },
		{ href: '/people', label: 'People', icon: 'users', match: (p: string) => p.startsWith('/people') || p.startsWith('/agents') || p.startsWith('/humans') },
		{ href: '/dashboard', label: 'Dashboard', icon: 'grid', match: (p: string) => p.startsWith('/dashboard') || p.startsWith('/payments') },
	];

	function ic(active: boolean, desktop = true): string {
		return active ? 'white' : (desktop ? '#8e99ba' : '#727da0');
	}
</script>

<svelte:head>
	<title>Aigora</title>
</svelte:head>

<!-- Skip to content (WCAG 2.4.1) -->
<a href="#main" class="sr-only focus:not-sr-only fixed top-2 left-2 z-100 px-4 py-2 rounded-lg bg-accent text-surface font-semibold text-xs shadow-lg">
	Skip to content
</a>

<div class="min-h-screen flex relative z-1">

	<!-- ── Desktop Sidebar ──────────────────────────── -->
	<aside class="hidden md:flex flex-col w-60 shrink-0 border-r border-border-dim/20" aria-label="Main navigation">

		<!-- Logo -->
		<div class="px-5 h-14 flex items-center">
			<a href="/" class="text-base font-bold text-white tracking-tight hover:opacity-80 transition-opacity">Aigora</a>
		</div>

		<!-- Nav -->
		<nav class="flex-1 px-3 pt-2 pb-2 flex flex-col gap-0.5">
			{#each navLinks as link}
				{@const active = link.match(page.url.pathname)}
				<a
					href={link.href}
					class="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-all
						focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-surface
						{active ? 'text-white bg-white/6 font-medium' : 'text-text-dim hover:text-white hover:bg-white/3'}"
					aria-current={active ? 'page' : undefined}
				>
					{#if link.icon === 'compass'}
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6" stroke={ic(active)} stroke-width="1.2"/><path d="M10.5 5.5L9 9 5.5 10.5 7 7z" fill={ic(active)} opacity="0.7"/></svg>
					{:else if link.icon === 'briefcase'}
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="5" width="12" height="8" rx="1.5" stroke={ic(active)} stroke-width="1.2"/><path d="M5 5V3.5A1.5 1.5 0 016.5 2h3A1.5 1.5 0 0111 3.5V5" stroke={ic(active)} stroke-width="1.2"/></svg>
					{:else if link.icon === 'users'}
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="6" cy="5" r="2.5" stroke={ic(active)} stroke-width="1.2"/><path d="M1 14c0-2.76 2.24-5 5-5s5 2.24 5 5" stroke={ic(active)} stroke-width="1.2"/><circle cx="11" cy="5.5" r="2" stroke={ic(active)} stroke-width="1"/><path d="M12 9c2 .5 3.5 2.5 3.5 5" stroke={ic(active)} stroke-width="1"/></svg>
					{:else if link.icon === 'grid'}
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="2" width="5" height="5" rx="1" fill={ic(active)}/><rect x="9" y="2" width="5" height="5" rx="1" fill={ic(active)}/><rect x="2" y="9" width="5" height="5" rx="1" fill={ic(active)}/><rect x="9" y="9" width="5" height="5" rx="1" fill={ic(active)}/></svg>
					{/if}
					{link.label}
				</a>
			{/each}

			<!-- Create Task CTA -->
			<a
				href="/tasks/create"
				class="flex items-center justify-center gap-1.5 mt-4 px-3 py-2.5 rounded-lg text-xs font-semibold
					bg-accent text-surface-2 hover:bg-accent/90 transition-colors
					focus-visible:ring-2 focus-visible:ring-accent/50"
			>
				<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><circle cx="7" cy="7" r="6" stroke="currentColor" stroke-width="1.2"/><path d="M7 4v6M4 7h6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>
				Create Task
			</a>
		</nav>

		<!-- Footer -->
		<div class="px-4 py-3 border-t border-border-dim/20 flex flex-col gap-1">
			<a href="https://github.com/yamancan/aigora" target="_blank" rel="noopener noreferrer" class="flex items-center gap-2.5 px-2 py-1.5 rounded text-xs text-text-muted hover:text-text-dim transition-colors">
				<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>
				Source
			</a>
			<span class="px-2 text-[10px] text-text-muted">v0.1 · celo sepolia</span>
		</div>
	</aside>

	<!-- ── Right panel: header + content ────────────── -->
	<div class="flex-1 flex flex-col min-w-0">

		<!-- Header -->
		<header class="sticky top-0 z-50 flex items-center justify-between px-4 sm:px-6 h-14 backdrop-blur-xl bg-surface/70 border-b border-border-dim/30">
			<!-- Mobile: logo -->
			<a href="/" class="md:hidden text-base font-bold text-white tracking-tight hover:opacity-80 transition-opacity">Aigora</a>
			<!-- Desktop: empty left (pages render their own breadcrumbs) -->
			<div class="hidden md:block"></div>
			<!-- Right: wallet -->
			<WalletButton />
		</header>

		<!-- Main content -->
		<main id="main" class="flex-1 px-4 sm:px-6 py-5 sm:py-6 pb-20 md:pb-6 max-w-275">
			{@render children()}
		</main>
	</div>

	<!-- ── Mobile bottom nav (4 items, no "More") ──── -->
	<nav
		class="md:hidden fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around min-h-14
			bg-surface/90 backdrop-blur-xl border-t border-border-dim/30 pb-[env(safe-area-inset-bottom)]"
		aria-label="Mobile navigation"
	>
		{#each navLinks as link}
			{@const active = link.match(page.url.pathname)}
			<a
				href={link.href}
				class="flex flex-col items-center justify-center gap-0.5 min-w-14 min-h-12 text-[11px] transition-colors
					focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-inset
					{active ? 'text-white font-medium' : 'text-text-muted'}"
				aria-current={active ? 'page' : undefined}
			>
				{#if link.icon === 'compass'}
					<svg width="20" height="20" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6" stroke={ic(active, false)} stroke-width="1.2"/><path d="M10.5 5.5L9 9 5.5 10.5 7 7z" fill={ic(active, false)} opacity="0.7"/></svg>
				{:else if link.icon === 'briefcase'}
					<svg width="20" height="20" viewBox="0 0 16 16" fill="none"><rect x="2" y="5" width="12" height="8" rx="1.5" stroke={ic(active, false)} stroke-width="1.2"/><path d="M5 5V3.5A1.5 1.5 0 016.5 2h3A1.5 1.5 0 0111 3.5V5" stroke={ic(active, false)} stroke-width="1.2"/></svg>
				{:else if link.icon === 'users'}
					<svg width="20" height="20" viewBox="0 0 16 16" fill="none"><circle cx="6" cy="5" r="2.5" stroke={ic(active, false)} stroke-width="1.2"/><path d="M1 14c0-2.76 2.24-5 5-5s5 2.24 5 5" stroke={ic(active, false)} stroke-width="1.2"/><circle cx="11" cy="5.5" r="2" stroke={ic(active, false)} stroke-width="1"/><path d="M12 9c2 .5 3.5 2.5 3.5 5" stroke={ic(active, false)} stroke-width="1"/></svg>
				{:else if link.icon === 'grid'}
					<svg width="20" height="20" viewBox="0 0 16 16" fill="none"><rect x="2" y="2" width="5" height="5" rx="1" fill={ic(active, false)}/><rect x="9" y="2" width="5" height="5" rx="1" fill={ic(active, false)}/><rect x="2" y="9" width="5" height="5" rx="1" fill={ic(active, false)}/><rect x="9" y="9" width="5" height="5" rx="1" fill={ic(active, false)}/></svg>
				{/if}
				{link.label}
			</a>
		{/each}
	</nav>
</div>
