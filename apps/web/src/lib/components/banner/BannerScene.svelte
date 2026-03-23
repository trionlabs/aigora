<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title,
		subtitle = '',
		children,
		info
	}: {
		title: string;
		subtitle?: string;
		children: Snippet;
		info?: Snippet;
	} = $props();
</script>

<div class="banner-scene relative h-full overflow-hidden">
	<!-- Goo SVG filter -->
	<svg class="absolute" width="0" height="0" aria-hidden="true">
		<defs>
			<filter id="banner-goo">
				<feGaussianBlur in="SourceGraphic" stdDeviation="10" result="blur" />
				<feColorMatrix in="blur" mode="matrix"
					values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -9" result="goo" />
				<feComposite in="SourceGraphic" in2="goo" operator="atop" />
			</filter>
		</defs>
	</svg>

	<!-- Lava background -->
	<div class="banner-lava-container absolute inset-0 z-0" aria-hidden="true">
		<div class="banner-lava-blob banner-blob-1"></div>
		<div class="banner-lava-blob banner-blob-2"></div>
		<div class="banner-lava-blob banner-blob-3"></div>
	</div>

	<!-- Film grain -->
	<div class="banner-grain absolute inset-0 z-[1] pointer-events-none" aria-hidden="true"></div>

	<!-- Floating particles -->
	<div class="absolute inset-0 z-[2] pointer-events-none overflow-hidden" aria-hidden="true">
		<div class="banner-particle" style="left:15%;top:20%;--dur:4s;--delay:0s"></div>
		<div class="banner-particle" style="left:70%;top:40%;--dur:3.5s;--delay:1.2s"></div>
		<div class="banner-particle" style="left:40%;top:65%;--dur:5s;--delay:0.6s"></div>
		<div class="banner-particle" style="left:80%;top:80%;--dur:4.2s;--delay:2s"></div>
	</div>

	<!-- Animated illustration (per-page) -->
	<div class="relative z-10 flex flex-col items-center justify-center px-5 pt-10" style="min-height: 280px">
		{@render children()}
	</div>

	<!-- Title + subtitle overlay -->
	<div class="relative z-20 px-5 pb-4 pt-3">
		<div class="border-t border-white/[0.06] pt-4">
			<h3 class="text-xs font-bold uppercase tracking-[0.14em] text-accent/70 mb-1">{title}</h3>
			{#if subtitle}
				<p class="text-[11px] text-text-dim/70 leading-relaxed">{subtitle}</p>
			{/if}
		</div>
	</div>

	<!-- Info section -->
	{#if info}
		<div class="relative z-20 px-5 pb-5 overflow-y-auto" style="max-height: calc(100vh - 480px); scrollbar-width: thin; scrollbar-color: rgba(130,130,130,0.15) transparent;">
			<div class="space-y-3">
				{@render info()}
			</div>
		</div>
	{/if}
</div>

<style>
	/* Lava container with goo filter */
	.banner-lava-container {
		filter: url(#banner-goo);
		opacity: 0.12;
		background: rgb(200, 230, 64);
		mask-image: radial-gradient(ellipse 90% 70% at 50% 50%, black 15%, transparent 72%);
		-webkit-mask-image: radial-gradient(ellipse 90% 70% at 50% 50%, black 15%, transparent 72%);
	}

	.banner-lava-blob {
		position: absolute;
		background: rgb(10, 12, 18);
		will-change: transform, border-radius;
	}

	.banner-blob-1 {
		width: 110px;
		height: 120px;
		border-radius: 42% 58% 62% 38% / 45% 55% 45% 55%;
		animation: bLava1 14s ease-in-out infinite, bMorph1 8s ease-in-out infinite;
	}
	.banner-blob-2 {
		width: 90px;
		height: 130px;
		border-radius: 55% 45% 38% 62% / 52% 48% 52% 48%;
		animation: bLava2 18s ease-in-out infinite, bMorph2 10s ease-in-out infinite;
		animation-delay: -5s, -3s;
	}
	.banner-blob-3 {
		width: 80px;
		height: 100px;
		border-radius: 48% 52% 55% 45% / 60% 40% 58% 42%;
		animation: bLava3 16s ease-in-out infinite, bMorph1 9s ease-in-out infinite;
		animation-delay: -10s, -6s;
	}

	/* Vertical-biased lava paths */
	@keyframes bLava1 {
		0%   { transform: translate(10%, 5%) scale(1); }
		25%  { transform: translate(50%, 30%) scale(1.15); }
		50%  { transform: translate(30%, 60%) scale(0.9); }
		75%  { transform: translate(60%, 40%) scale(1.1); }
		100% { transform: translate(10%, 5%) scale(1); }
	}
	@keyframes bLava2 {
		0%   { transform: translate(55%, 10%) scale(1); }
		33%  { transform: translate(20%, 50%) scale(1.2); }
		66%  { transform: translate(65%, 70%) scale(0.85); }
		100% { transform: translate(55%, 10%) scale(1); }
	}
	@keyframes bLava3 {
		0%   { transform: translate(40%, 65%) scale(1); }
		30%  { transform: translate(70%, 20%) scale(1.25); }
		60%  { transform: translate(15%, 40%) scale(0.9); }
		100% { transform: translate(40%, 65%) scale(1); }
	}

	/* Organic morphing */
	@keyframes bMorph1 {
		0%, 100% { border-radius: 42% 58% 62% 38% / 45% 55% 45% 55%; }
		33%      { border-radius: 55% 45% 35% 65% / 58% 42% 55% 45%; }
		66%      { border-radius: 38% 62% 52% 48% / 42% 58% 48% 52%; }
	}
	@keyframes bMorph2 {
		0%, 100% { border-radius: 55% 45% 38% 62% / 52% 48% 52% 48%; }
		50%      { border-radius: 40% 60% 58% 42% / 45% 55% 40% 60%; }
	}

	/* Film grain */
	.banner-grain {
		opacity: 0.035;
		background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='a'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.75' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23a)'/%3E%3C/svg%3E");
		background-size: 300px 300px;
	}

	/* Floating particles */
	.banner-particle {
		position: absolute;
		width: 2.5px;
		height: 2.5px;
		border-radius: 50%;
		background: rgba(200, 230, 64, 0.25);
		animation: bParticle var(--dur, 4s) ease-in-out infinite;
		animation-delay: var(--delay, 0s);
	}
	@keyframes bParticle {
		0%, 100% { transform: translateY(0) translateX(0); opacity: 0.15; }
		50%      { transform: translateY(-12px) translateX(4px); opacity: 0.4; }
	}

	/* Reduced motion */
	@media (prefers-reduced-motion: reduce) {
		.banner-lava-blob { animation: none; }
		.banner-particle { animation: none; opacity: 0.2; }
	}
</style>
