<!-- Agent Network: Mesh of 6 nodes with signal pulses traveling between them -->
<svg viewBox="0 0 240 240" class="w-full max-w-[240px] mx-auto" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Agent network mesh">
	<!-- Connection lines between adjacent nodes -->
	<line x1="60" y1="50" x2="180" y2="50" class="agent-line" />
	<line x1="60" y1="50" x2="40" y2="120" class="agent-line" />
	<line x1="60" y1="50" x2="200" y2="120" class="agent-line" />
	<line x1="180" y1="50" x2="200" y2="120" class="agent-line" />
	<line x1="180" y1="50" x2="40" y2="120" class="agent-line" />
	<line x1="40" y1="120" x2="60" y2="190" class="agent-line" />
	<line x1="40" y1="120" x2="180" y2="190" class="agent-line" />
	<line x1="200" y1="120" x2="180" y2="190" class="agent-line" />
	<line x1="60" y1="190" x2="180" y2="190" class="agent-line" />

	<!-- Signal dots traveling along select lines -->
	<circle r="2.5" class="agent-signal">
		<animateMotion dur="2.5s" repeatCount="indefinite" path="M60,50 L180,50" />
	</circle>
	<circle r="2.5" class="agent-signal">
		<animateMotion dur="3s" repeatCount="indefinite" path="M180,50 L200,120" begin="0.8s" />
	</circle>
	<circle r="2.5" class="agent-signal">
		<animateMotion dur="3.2s" repeatCount="indefinite" path="M40,120 L180,190" begin="1.5s" />
	</circle>
	<circle r="2.5" class="agent-signal">
		<animateMotion dur="2.8s" repeatCount="indefinite" path="M200,120 L180,190" begin="0.4s" />
	</circle>

	<!-- Node 1 (60,50) -->
	<g class="agent-node agent-node-1">
		<circle cx="60" cy="50" r="12" class="agent-node-bg" />
		<text x="60" y="54" class="agent-label">A1</text>
	</g>

	<!-- Node 2 (180,50) — active node -->
	<g class="agent-node agent-node-2">
		<circle cx="180" cy="50" r="14" class="agent-node-bg agent-active-bg" />
		<circle cx="180" cy="50" r="20" class="agent-glow" />
		<text x="180" y="54" class="agent-label agent-active-text">A2</text>
	</g>

	<!-- Node 3 (40,120) -->
	<g class="agent-node agent-node-3">
		<circle cx="40" cy="120" r="12" class="agent-node-bg" />
		<text x="40" y="124" class="agent-label">A3</text>
	</g>

	<!-- Node 4 (200,120) -->
	<g class="agent-node agent-node-4">
		<circle cx="200" cy="120" r="12" class="agent-node-bg" />
		<text x="200" y="124" class="agent-label">A4</text>
	</g>

	<!-- Node 5 (60,190) -->
	<g class="agent-node agent-node-5">
		<circle cx="60" cy="190" r="12" class="agent-node-bg" />
		<text x="60" y="194" class="agent-label">A5</text>
	</g>

	<!-- Node 6 (180,190) -->
	<g class="agent-node agent-node-6">
		<circle cx="180" cy="190" r="12" class="agent-node-bg" />
		<text x="180" y="194" class="agent-label">A6</text>
	</g>
</svg>

<style>
	.agent-line {
		stroke: rgba(200, 230, 64, 0.1);
		stroke-width: 0.75;
		stroke-dasharray: 3 5;
		animation: bannerFlow 2s linear infinite;
	}
	.agent-signal {
		fill: rgba(200, 230, 64, 0.7);
	}
	.agent-node {
		animation: bannerPulse 3s ease-in-out infinite;
	}
	.agent-node-1 { animation-delay: 0s; }
	.agent-node-2 { animation-delay: 0.5s; }
	.agent-node-3 { animation-delay: 1s; }
	.agent-node-4 { animation-delay: 1.5s; }
	.agent-node-5 { animation-delay: 2s; }
	.agent-node-6 { animation-delay: 2.5s; }
	.agent-node-bg {
		fill: rgba(200, 230, 64, 0.06);
		stroke: rgba(200, 230, 64, 0.2);
		stroke-width: 0.75;
	}
	.agent-active-bg {
		fill: rgba(200, 230, 64, 0.1);
		stroke: rgba(200, 230, 64, 0.4);
		stroke-width: 1;
	}
	.agent-glow {
		fill: none;
		stroke: rgba(200, 230, 64, 0.12);
		stroke-width: 1;
		animation: agentGlow 2.5s ease-in-out infinite;
	}
	.agent-label {
		fill: rgba(200, 230, 64, 0.5);
		font-size: 7px;
		font-weight: 700;
		font-family: var(--font-mono);
		text-anchor: middle;
	}
	.agent-active-text {
		fill: rgba(200, 230, 64, 0.8);
	}

	@keyframes agentGlow {
		0%, 100% { opacity: 0.4; transform: scale(1); }
		50% { opacity: 1; transform: scale(1.1); }
	}

	@media (prefers-reduced-motion: reduce) {
		.agent-line { animation: none; }
		.agent-signal { display: none; }
		.agent-node, .agent-glow { animation: none; opacity: 0.7; }
	}
</style>
