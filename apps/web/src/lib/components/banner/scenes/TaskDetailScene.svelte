<!-- Escrow Lock: Central lock with orbiting coins -->
<script lang="ts">
	let { status = 0 }: { status?: number } = $props();
</script>

<svg viewBox="0 0 240 240" class="w-full max-w-[240px] mx-auto" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Escrow lock animation">
	<!-- Outer pulse ring -->
	<circle cx="120" cy="120" r="50" class="escrow-ring-pulse" />

	<!-- Orbital paths (visible tracks) -->
	<circle cx="120" cy="120" r="60" class="escrow-orbit-path" />
	<circle cx="120" cy="120" r="72" class="escrow-orbit-path" />
	<circle cx="120" cy="120" r="84" class="escrow-orbit-path" />

	<!-- Orbiting coins -->
	<g class="escrow-coin escrow-coin-1">
		<circle cx="180" cy="120" r="5" class="escrow-coin-bg" />
		<text x="180" y="123" class="escrow-coin-label">$</text>
	</g>
	<g class="escrow-coin escrow-coin-2">
		<circle cx="120" cy="48" r="5" class="escrow-coin-bg" />
		<text x="120" y="51" class="escrow-coin-label">$</text>
	</g>
	<g class="escrow-coin escrow-coin-3">
		<circle cx="36" cy="120" r="5" class="escrow-coin-bg" />
		<text x="36" y="123" class="escrow-coin-label">$</text>
	</g>

	<!-- Central lock body -->
	<g class="escrow-center">
		<circle cx="120" cy="120" r="30" class="escrow-center-bg" />

		<!-- Lock shackle (U shape) -->
		<rect
			x="110" y="95"
			width="20" height="14" rx="7"
			class="escrow-shackle"
			style="transform: translateY({status >= 3 ? -3 : 0}px); transition: transform 0.5s ease"
		/>

		<!-- Lock body -->
		<rect x="106" y="107" width="28" height="22" rx="3" class="escrow-body" />

		<!-- Keyhole -->
		<circle cx="120" cy="115" r="2.5" class="escrow-keyhole" />
		<rect x="118.5" y="115" width="3" height="6" rx="1" class="escrow-keyhole" />
	</g>

	<!-- Status label -->
	<text x="120" y="218" class="escrow-status-label">
		{status >= 3 ? 'RELEASED' : 'LOCKED'}
	</text>
</svg>

<style>
	.escrow-ring-pulse {
		fill: none;
		stroke: rgba(200, 230, 64, 0.1);
		stroke-width: 1;
		animation: bannerPulse 3s ease-in-out infinite;
	}
	.escrow-orbit-path {
		fill: none;
		stroke: rgba(200, 230, 64, 0.06);
		stroke-width: 0.5;
		stroke-dasharray: 2 4;
	}
	.escrow-coin {
		transform-origin: 120px 120px;
	}
	.escrow-coin-1 {
		animation: escrowOrbit1 6s linear infinite;
	}
	.escrow-coin-2 {
		animation: escrowOrbit2 8s linear infinite;
	}
	.escrow-coin-3 {
		animation: escrowOrbit3 10s linear infinite;
	}
	.escrow-coin-bg {
		fill: rgba(200, 230, 64, 0.1);
		stroke: rgba(200, 230, 64, 0.3);
		stroke-width: 0.75;
	}
	.escrow-coin-label {
		fill: rgba(200, 230, 64, 0.6);
		font-size: 7px;
		font-weight: 700;
		font-family: var(--font-mono);
		text-anchor: middle;
	}
	.escrow-center-bg {
		fill: rgba(200, 230, 64, 0.06);
		stroke: rgba(200, 230, 64, 0.25);
		stroke-width: 1;
	}
	.escrow-shackle {
		fill: none;
		stroke: rgba(200, 230, 64, 0.5);
		stroke-width: 2;
		transition: transform 0.5s ease;
	}
	.escrow-body {
		fill: rgba(200, 230, 64, 0.08);
		stroke: rgba(200, 230, 64, 0.4);
		stroke-width: 1;
	}
	.escrow-keyhole {
		fill: rgba(200, 230, 64, 0.5);
	}
	.escrow-center {
		animation: bannerPulse 4s ease-in-out infinite;
	}
	.escrow-status-label {
		fill: rgba(200, 230, 64, 0.3);
		font-size: 8px;
		font-weight: 700;
		font-family: var(--font-mono);
		text-anchor: middle;
		letter-spacing: 0.12em;
	}

	@keyframes escrowOrbit1 {
		0% { transform: rotate(0deg); }
		100% { transform: rotate(360deg); }
	}
	@keyframes escrowOrbit2 {
		0% { transform: rotate(120deg); }
		100% { transform: rotate(480deg); }
	}
	@keyframes escrowOrbit3 {
		0% { transform: rotate(240deg); }
		100% { transform: rotate(600deg); }
	}

	@media (prefers-reduced-motion: reduce) {
		.escrow-coin-1, .escrow-coin-2, .escrow-coin-3 { animation: none; }
		.escrow-ring-pulse, .escrow-center { animation: none; opacity: 0.7; }
	}
</style>
