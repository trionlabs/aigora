<!-- API Pulse: Client→Service request/response cycle -->
<svg viewBox="0 0 240 240" class="w-full max-w-[240px] mx-auto" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="API request response cycle">
	<!-- Left node (Client) -->
	<g class="scene-node" style="animation-delay: 0.1s">
		<circle cx="50" cy="120" r="22" class="scene-node-bg" />
		<text x="50" y="118" class="scene-label">C</text>
		<text x="50" y="128" class="scene-sublabel">Client</text>
	</g>

	<!-- Right node (Service) -->
	<g class="scene-node" style="animation-delay: 0.3s">
		<circle cx="190" cy="120" r="22" class="scene-node-bg" />
		<text x="190" y="118" class="scene-label">S</text>
		<text x="190" y="128" class="scene-sublabel">Service</text>
	</g>

	<!-- Activity rings pulsing around Service node -->
	<circle cx="190" cy="120" r="28" class="pulse-ring" />
	<circle cx="190" cy="120" r="34" class="pulse-ring" style="animation-delay: 0.8s" />

	<!-- Request line (top) -->
	<line x1="72" y1="108" x2="168" y2="108" class="scene-line" />
	<!-- Response line (bottom) -->
	<line x1="168" y1="132" x2="72" y2="132" class="scene-line" style="animation-delay: 0.5s" />

	<!-- Arrow hints -->
	<text x="130" y="103" class="arrow-label">req →</text>
	<text x="110" y="145" class="arrow-label">← res</text>

	<!-- Request dot: left→right on top line -->
	<circle r="3" class="scene-dot">
		<animateMotion dur="2s" repeatCount="indefinite" path="M72,108 L168,108" />
	</circle>

	<!-- Response dot: right→left on bottom line -->
	<circle r="3" class="scene-dot" style="opacity: 0.8">
		<animateMotion dur="2s" repeatCount="indefinite" begin="1s" path="M168,132 L72,132" />
	</circle>

	<!-- "402" flash text near center -->
	<text x="120" y="123" class="flash-402">402</text>
</svg>

<style>
	.scene-line {
		stroke: rgba(200, 230, 64, 0.15);
		stroke-width: 1;
		stroke-dasharray: 4 4;
		animation: bannerFlow 1.5s linear infinite;
	}
	.scene-dot {
		fill: rgba(200, 230, 64, 0.7);
	}
	.scene-node {
		animation: bannerPulse 3s ease-in-out infinite;
	}
	.scene-node-bg {
		fill: rgba(200, 230, 64, 0.06);
		stroke: rgba(200, 230, 64, 0.2);
		stroke-width: 0.75;
	}
	.scene-label {
		fill: rgba(200, 230, 64, 0.6);
		font-size: 11px;
		font-weight: 700;
		font-family: var(--font-mono);
		text-anchor: middle;
	}
	.scene-sublabel {
		fill: rgba(200, 230, 64, 0.3);
		font-size: 7px;
		font-weight: 600;
		font-family: var(--font-sans);
		text-anchor: middle;
	}
	.arrow-label {
		fill: rgba(200, 230, 64, 0.2);
		font-size: 7px;
		font-weight: 600;
		font-family: var(--font-mono);
		text-anchor: middle;
	}
	.pulse-ring {
		fill: none;
		stroke: rgba(200, 230, 64, 0.12);
		stroke-width: 0.75;
		animation: bannerPulse 2.5s ease-in-out infinite;
	}
	.flash-402 {
		fill: rgba(200, 230, 64, 0.6);
		font-size: 10px;
		font-weight: 700;
		font-family: var(--font-mono);
		text-anchor: middle;
		animation: flash402 2s ease-in-out infinite;
	}

	@keyframes flash402 {
		0%, 40%, 100% { opacity: 0; }
		45%, 55% { opacity: 1; }
		60% { opacity: 0; }
	}

	@media (prefers-reduced-motion: reduce) {
		.scene-line { animation: none; }
		.scene-dot { display: none; }
		.scene-node, .pulse-ring { animation: none; opacity: 0.7; }
		.flash-402 { animation: none; opacity: 0.5; }
	}
</style>
