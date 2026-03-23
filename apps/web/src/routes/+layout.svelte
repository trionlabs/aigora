<script lang="ts">
	import '../app.css';
	import WalletButton from '$lib/components/WalletButton.svelte';
	import NotificationBell from '$lib/components/NotificationBell.svelte';
	import { wallet } from '$lib/wallet.svelte';
	import { page } from '$app/state';
	import { Compass, Briefcase, UserCheck, Bot, Zap, LayoutGrid, CirclePlus, Github, ShieldCheck } from 'lucide-svelte';
	import AigoraLogo from '$lib/components/AigoraLogo.svelte';
	import InfoBanner from '$lib/components/banner/InfoBanner.svelte';
	import { bannerStore } from '$lib/banner.svelte';
	let { children } = $props();

	const navLinks = [
		{ href: '/', label: 'Explore', icon: Compass, match: (p: string) => p === '/' },
		{ href: '/tasks', label: 'Tasks', icon: Briefcase, match: (p: string) => p.startsWith('/tasks'), badge: 'BETA' },
		{ href: '/services', label: 'Services', icon: Zap, match: (p: string) => p.startsWith('/services') },
		{ href: '/humans', label: 'Humans', icon: UserCheck, match: (p: string) => p.startsWith('/humans') },
		{ href: '/agents', label: 'Agents', icon: Bot, match: (p: string) => p.startsWith('/agents') },
		{ href: '/kyc', label: 'KYC', icon: ShieldCheck, match: (p: string) => p.startsWith('/kyc') },
		{ href: '/dashboard', label: 'Dashboard', icon: LayoutGrid, match: (p: string) => p.startsWith('/dashboard') || p.startsWith('/payments') },
	];
</script>

<svelte:head>
	<title>Aigora</title>
</svelte:head>

<!-- Skip to content (WCAG 2.4.1) -->
<a href="#main" class="sr-only focus:not-sr-only fixed top-2 left-2 z-100 px-4 py-2 rounded-lg bg-accent text-surface font-semibold text-xs shadow-lg">
	Skip to content
</a>

<div class="min-h-screen flex flex-col relative z-1">

	<!-- ── Header (full-width, always on top) ──────── -->
	<header class="sticky top-0 z-50 flex items-center justify-between px-4 sm:px-6 h-14 backdrop-blur-xl bg-surface/70 border-b border-border-dim/30">
		<!-- Logo -->
		<a href="/" class="flex items-center gap-2.5 hover:opacity-80 transition-opacity">
			<AigoraLogo size={22} />
			<span class="text-base font-bold text-white tracking-tight">Aigora</span>
		</a>
		<!-- Right: notifications + wallet -->
		<div class="flex items-center gap-1">
			{#if wallet.isConnected && wallet.address}
				<NotificationBell wallet={wallet.address} />
			{/if}
			<WalletButton />
		</div>
	</header>

	<!-- ── Body: sidebar + content ─────────────────── -->
	<div class="flex-1 flex min-w-0">

		<!-- ── Desktop Sidebar ──────────────────────── -->
		<aside class="hidden md:flex flex-col w-60 shrink-0 border-r border-border-dim/20" aria-label="Main navigation">

			<!-- Nav -->
			<nav class="flex-1 px-3 pt-4 pb-2 flex flex-col gap-0.5">
				{#each navLinks as link}
					{@const active = link.match(page.url.pathname)}
					<a
						href={link.href}
						class="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-all
							focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-surface
							{active ? 'text-white bg-white/6 font-medium' : 'text-text-dim hover:text-white hover:bg-white/3'}"
						aria-current={active ? 'page' : undefined}
					>
						<link.icon size={16} strokeWidth={1.5} />
						{link.label}
						{#if link.badge}
							<span class="ml-auto text-[9px] font-bold tracking-wider px-1.5 py-0.5 rounded bg-accent/10 text-accent border border-accent/20">{link.badge}</span>
						{/if}
					</a>
				{/each}

				<!-- Create Task CTA -->
				<a
					href="/tasks/create"
					class="flex items-center justify-center gap-1.5 mt-4 px-3 py-2.5 rounded-lg text-xs font-semibold
						bg-accent text-surface-2 hover:bg-accent/90 transition-colors
						focus-visible:ring-2 focus-visible:ring-accent/50"
				>
					<CirclePlus size={14} strokeWidth={1.5} />
					Create Task
				</a>
				<a
					href="/agents/register"
					class="flex items-center justify-center gap-1.5 mt-2 px-3 py-2.5 rounded-lg text-xs font-semibold
						border border-accent/30 text-accent hover:bg-accent-dim transition-colors
						focus-visible:ring-2 focus-visible:ring-accent/50"
				>
					<Bot size={14} strokeWidth={1.5} />
					Register Agent
				</a>
			</nav>

			<!-- Footer -->
			<div class="px-4 py-3 border-t border-border-dim/20 flex flex-col gap-1">
				<a href="https://github.com/trionlabs/aigora" target="_blank" rel="noopener noreferrer" class="flex items-center gap-2.5 px-2 py-1.5 rounded text-xs text-text-muted hover:text-text-dim transition-colors">
					<Github size={14} strokeWidth={1.5} />
					Source
				</a>
				<span class="px-2 text-[10px] text-text-muted">v0.1 · celo sepolia</span>
			</div>
		</aside>

		<!-- ── Content panel ───────────────────────── -->
		<main id="main" class="flex-1 px-4 sm:px-6 py-5 sm:py-6 pb-20 md:pb-6 max-w-275 overflow-y-auto">
			{@render children()}
		</main>

		<!-- ── Right Info Banner (xl+ only) ──────────── -->
		{#if bannerStore.current}
			{@const BannerComponent = bannerStore.current.component}
			<aside class="hidden xl:block w-80 shrink-0 border-l border-border-dim/20" aria-label="Page information">
				<InfoBanner>
					<BannerComponent {...bannerStore.current.props} />
				</InfoBanner>
			</aside>
		{/if}
	</div>

	<!-- ── Mobile bottom nav ──── -->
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
				<div class="relative">
					<link.icon size={20} strokeWidth={1.5} />
					{#if link.badge}
						<span class="absolute -top-1.5 -right-3 text-[7px] font-bold px-1 py-px rounded bg-accent/15 text-accent">{link.badge}</span>
					{/if}
				</div>
				{link.label}
			</a>
		{/each}
	</nav>
</div>
