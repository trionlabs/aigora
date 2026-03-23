<!-- x402 Flow: vertical 3-stage pipeline — Request → Payment → Response -->
<svg viewBox="0 0 240 240" class="w-full max-w-[240px] mx-auto" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="x402 payment flow">
	<!-- Stage 1: Request bar -->
	<rect x="60" y="40" width="120" height="32" rx="6" class="stage-bar" />
	<text x="120" y="60" class="stage-label">REQ</text>

	<!-- Connector line 1→2 -->
	<line x1="120" y1="72" x2="120" y2="100" class="connector-line" />
	<!-- Flowing dot down connector 1 -->
	<circle r="2.5" class="scene-dot">
		<animateMotion dur="1.8s" repeatCount="indefinite" path="M120,72 L120,100" />
	</circle>

	<!-- Stage 2: Payment bar -->
	<rect x="60" y="100" width="120" height="32" rx="6" class="stage-bar" />
	<text x="108" y="120" class="stage-label">$</text>

	<!-- Coin circle that pulses -->
	<circle cx="140" cy="116" r="7" class="coin-circle" />
	<circle cx="140" cy="116" r="7" class="coin-pulse" />
	<text x="140" y="119" class="coin-text">¢</text>

	<!-- Connector line 2→3 -->
	<line x1="120" y1="132" x2="120" y2="160" class="connector-line" style="animation-delay: 0.4s" />
	<!-- Flowing dot down connector 2 -->
	<circle r="2.5" class="scene-dot">
		<animateMotion dur="1.8s" repeatCount="indefinite" begin="0.9s" path="M120,132 L120,160" />
	</circle>

	<!-- Stage 3: Response bar -->
	<rect x="60" y="160" width="120" height="32" rx="6" class="stage-bar" />
	<text x="112" y="180" class="stage-label">RES</text>

	<!-- Checkmark that appears after delay -->
	<g class="checkmark">
		<path d="M136,176 l4,4 l8,-8" class="check-path">
			<animate attributeName="stroke-dashoffset" from="20" to="0" dur="0.6s" fill="freeze" begin="2s" calcMode="spline" keySplines="0.4 0 0.2 1" />
		</path>
	</g>

	<!-- Stage sublabels -->
	<text x="120" y="36" class="scene-sublabel">Request</text>
	<text x="120" y="96" class="scene-sublabel">Payment</text>
	<text x="120" y="156" class="scene-sublabel">Response</text>

	<!-- Decorative side dots -->
	<circle cx="50" cy="56" r="1.5" class="side-dot" style="animation-delay: 0s" />
	<circle cx="50" cy="116" r="1.5" class="side-dot" style="animation-delay: 0.6s" />
	<circle cx="50" cy="176" r="1.5" class="side-dot" style="animation-delay: 1.2s" />
</svg>

<style>
	.stage-bar {
		fill: rgba(200, 230, 64, 0.06);
		stroke: rgba(200, 230, 64, 0.2);
		stroke-width: 0.75;
	}
	.stage-label {
		fill: rgba(200, 230, 64, 0.6);
		font-size: 11px;
		font-weight: 700;
		font-family: var(--font-mono);
		text-anchor: middle;
	}
	.connector-line {
		stroke: rgba(200, 230, 64, 0.15);
		stroke-width: 1;
		stroke-dasharray: 3 3;
		animation: bannerFlow 1.5s linear infinite;
	}
	.scene-dot {
		fill: rgba(200, 230, 64, 0.7);
	}
	.scene-sublabel {
		fill: rgba(200, 230, 64, 0.25);
		font-size: 7px;
		font-weight: 600;
		font-family: var(--font-sans);
		text-anchor: middle;
	}
	.coin-circle {
		fill: rgba(200, 230, 64, 0.1);
		stroke: rgba(200, 230, 64, 0.3);
		stroke-width: 0.75;
	}
	.coin-pulse {
		fill: none;
		stroke: rgba(200, 230, 64, 0.15);
		stroke-width: 0.75;
		animation: bannerPulse 2s ease-in-out infinite;
	}
	.coin-text {
		fill: rgba(200, 230, 64, 0.5);
		font-size: 8px;
		font-weight: 700;
		font-family: var(--font-mono);
		text-anchor: middle;
	}
	.check-path {
		fill: none;
		stroke: rgba(200, 230, 64, 0.6);
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-dasharray: 20;
		stroke-dashoffset: 20;
	}
	.side-dot {
		fill: rgba(200, 230, 64, 0.3);
		animation: bannerPulse 3s ease-in-out infinite;
	}

	@media (prefers-reduced-motion: reduce) {
		.connector-line { animation: none; }
		.scene-dot { display: none; }
		.coin-pulse { animation: none; opacity: 0.5; }
		.side-dot { animation: none; opacity: 0.3; }
		.check-path { stroke-dashoffset: 0; }
	}
</style>
