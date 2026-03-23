<!-- Platform Flow: central node with 4 connected concept nodes, flowing data particles -->
<svg viewBox="0 0 240 240" class="w-full max-w-[240px] mx-auto" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Platform flow diagram">
	<!-- Connection lines (dashed, animated) -->
	<line x1="120" y1="120" x2="120" y2="35" class="scene-line" />
	<line x1="120" y1="120" x2="205" y2="120" class="scene-line" style="animation-delay: 0.3s" />
	<line x1="120" y1="120" x2="120" y2="205" class="scene-line" style="animation-delay: 0.6s" />
	<line x1="120" y1="120" x2="35" y2="120" class="scene-line" style="animation-delay: 0.9s" />

	<!-- Flowing dots on lines -->
	<circle r="2.5" class="scene-dot">
		<animateMotion dur="2.5s" repeatCount="indefinite" path="M120,120 L120,35" />
	</circle>
	<circle r="2.5" class="scene-dot" style="animation-delay: 0.6s">
		<animateMotion dur="2.8s" repeatCount="indefinite" path="M120,120 L205,120" begin="0.6s" />
	</circle>
	<circle r="2.5" class="scene-dot" style="animation-delay: 1.2s">
		<animateMotion dur="3s" repeatCount="indefinite" path="M120,120 L120,205" begin="1.2s" />
	</circle>
	<circle r="2.5" class="scene-dot" style="animation-delay: 1.8s">
		<animateMotion dur="2.6s" repeatCount="indefinite" path="M120,120 L35,120" begin="1.8s" />
	</circle>

	<!-- Outer nodes -->
	<!-- Task (top) -->
	<g class="scene-node" style="animation-delay: 0.2s">
		<circle cx="120" cy="35" r="18" class="scene-node-bg" />
		<text x="120" y="39" class="scene-label">T</text>
	</g>
	<!-- Agent (right) -->
	<g class="scene-node" style="animation-delay: 0.5s">
		<circle cx="205" cy="120" r="18" class="scene-node-bg" />
		<text x="205" y="124" class="scene-label">A</text>
	</g>
	<!-- Escrow (bottom) -->
	<g class="scene-node" style="animation-delay: 0.8s">
		<circle cx="120" cy="205" r="18" class="scene-node-bg" />
		<text x="120" y="209" class="scene-label">E</text>
	</g>
	<!-- Payment (left) -->
	<g class="scene-node" style="animation-delay: 1.1s">
		<circle cx="35" cy="120" r="18" class="scene-node-bg" />
		<text x="35" y="124" class="scene-label">$</text>
	</g>

	<!-- Central hub (Aigora) -->
	<circle cx="120" cy="120" r="24" class="scene-hub" />
	<circle cx="120" cy="120" r="24" class="scene-hub-pulse" />
	<text x="120" y="125" class="scene-hub-text">AI</text>

	<!-- Node labels -->
	<text x="120" y="62" class="scene-sublabel">Task</text>
	<text x="205" y="148" class="scene-sublabel">Agent</text>
	<text x="120" y="228" class="scene-sublabel">Escrow</text>
	<text x="35" y="148" class="scene-sublabel">Payment</text>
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
	.scene-hub {
		fill: rgba(200, 230, 64, 0.08);
		stroke: rgba(200, 230, 64, 0.4);
		stroke-width: 1;
	}
	.scene-hub-pulse {
		fill: none;
		stroke: rgba(200, 230, 64, 0.15);
		stroke-width: 1;
		animation: bannerPulse 2.5s ease-in-out infinite;
	}
	.scene-hub-text {
		fill: rgba(200, 230, 64, 0.8);
		font-size: 11px;
		font-weight: 700;
		font-family: var(--font-mono);
		text-anchor: middle;
	}
	.scene-label {
		fill: rgba(200, 230, 64, 0.6);
		font-size: 10px;
		font-weight: 700;
		font-family: var(--font-mono);
		text-anchor: middle;
	}
	.scene-sublabel {
		fill: rgba(200, 230, 64, 0.3);
		font-size: 8px;
		font-weight: 600;
		font-family: var(--font-sans);
		text-anchor: middle;
	}

	@media (prefers-reduced-motion: reduce) {
		.scene-line { animation: none; }
		.scene-dot { display: none; }
		.scene-node, .scene-hub-pulse { animation: none; opacity: 0.7; }
	}
</style>
