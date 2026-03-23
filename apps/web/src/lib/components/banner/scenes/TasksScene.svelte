<!-- Lifecycle Pipeline: 5 status dots vertically connected by animated energy line -->
<svg viewBox="0 0 240 240" class="w-full max-w-[240px] mx-auto" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Task lifecycle pipeline">
	<defs>
		<linearGradient id="tasks-flow-grad" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0%" stop-color="rgba(200, 230, 64, 0.05)" />
			<stop offset="50%" stop-color="rgba(200, 230, 64, 0.3)" />
			<stop offset="100%" stop-color="rgba(200, 230, 64, 0.05)" />
		</linearGradient>
	</defs>

	<!-- Vertical connection line -->
	<line x1="70" y1="30" x2="70" y2="190" class="tasks-line" />

	<!-- Flowing energy on the line -->
	<line x1="70" y1="30" x2="70" y2="190" class="tasks-energy" />

	<!-- Signal dot traveling down the line -->
	<circle r="3" class="tasks-signal">
		<animateMotion dur="3s" repeatCount="indefinite" path="M70,30 L70,190" />
	</circle>

	<!-- Step 1: Open -->
	<g class="tasks-node tasks-node-1">
		<circle cx="70" cy="30" r="10" class="tasks-node-bg" />
		<text x="70" y="34" class="tasks-label">1</text>
	</g>
	<text x="92" y="34" class="tasks-step-label">Open</text>

	<!-- Step 2: Bid -->
	<g class="tasks-node tasks-node-2">
		<circle cx="70" cy="70" r="10" class="tasks-node-bg" />
		<text x="70" y="74" class="tasks-label">2</text>
	</g>
	<text x="92" y="74" class="tasks-step-label">Bid</text>

	<!-- Step 3: Active (with orbital ring) -->
	<g class="tasks-node tasks-node-3">
		<circle cx="70" cy="110" r="12" class="tasks-node-bg tasks-active-bg" />
		<circle cx="70" cy="110" r="18" class="tasks-orbital" />
		<text x="70" y="114" class="tasks-label">3</text>
	</g>
	<text x="96" y="114" class="tasks-step-label tasks-active-label">Active</text>

	<!-- Step 4: Review -->
	<g class="tasks-node tasks-node-4">
		<circle cx="70" cy="150" r="10" class="tasks-node-bg" />
		<text x="70" y="154" class="tasks-label">4</text>
	</g>
	<text x="92" y="154" class="tasks-step-label">Review</text>

	<!-- Step 5: Done -->
	<g class="tasks-node tasks-node-5">
		<circle cx="70" cy="190" r="10" class="tasks-node-bg" />
		<text x="70" y="194" class="tasks-label">5</text>
	</g>
	<text x="92" y="194" class="tasks-step-label">Done</text>

	<!-- Decorative side dots -->
	<circle cx="170" cy="55" r="2" class="tasks-accent-dot" style="animation-delay: 0.5s" />
	<circle cx="185" cy="110" r="1.5" class="tasks-accent-dot" style="animation-delay: 1.2s" />
	<circle cx="165" cy="165" r="2" class="tasks-accent-dot" style="animation-delay: 1.8s" />
</svg>

<style>
	.tasks-line {
		stroke: rgba(200, 230, 64, 0.1);
		stroke-width: 1.5;
	}
	.tasks-energy {
		stroke: rgba(200, 230, 64, 0.2);
		stroke-width: 1.5;
		stroke-dasharray: 6 14;
		animation: tasksFlow 2s linear infinite;
	}
	.tasks-signal {
		fill: rgba(200, 230, 64, 0.7);
	}
	.tasks-node {
		animation: bannerPulse 3s ease-in-out infinite;
	}
	.tasks-node-1 { animation-delay: 0s; }
	.tasks-node-2 { animation-delay: 0.4s; }
	.tasks-node-3 { animation-delay: 0.8s; }
	.tasks-node-4 { animation-delay: 1.2s; }
	.tasks-node-5 { animation-delay: 1.6s; }
	.tasks-node-bg {
		fill: rgba(200, 230, 64, 0.06);
		stroke: rgba(200, 230, 64, 0.2);
		stroke-width: 0.75;
	}
	.tasks-active-bg {
		fill: rgba(200, 230, 64, 0.1);
		stroke: rgba(200, 230, 64, 0.35);
		stroke-width: 1;
	}
	.tasks-orbital {
		fill: none;
		stroke: rgba(200, 230, 64, 0.15);
		stroke-width: 0.75;
		stroke-dasharray: 3 5;
		transform-origin: 70px 110px;
		animation: tasksOrbit 6s linear infinite;
	}
	.tasks-label {
		fill: rgba(200, 230, 64, 0.6);
		font-size: 8px;
		font-weight: 700;
		font-family: var(--font-mono);
		text-anchor: middle;
	}
	.tasks-step-label {
		fill: rgba(200, 230, 64, 0.4);
		font-size: 9px;
		font-weight: 600;
		font-family: var(--font-sans);
	}
	.tasks-active-label {
		fill: rgba(200, 230, 64, 0.6);
	}
	.tasks-accent-dot {
		fill: rgba(200, 230, 64, 0.2);
		animation: bannerPulse 3s ease-in-out infinite;
	}

	@keyframes tasksFlow {
		0% { stroke-dashoffset: 20; }
		100% { stroke-dashoffset: 0; }
	}
	@keyframes tasksOrbit {
		0% { transform: rotate(0deg); }
		100% { transform: rotate(360deg); }
	}

	@media (prefers-reduced-motion: reduce) {
		.tasks-energy { animation: none; }
		.tasks-signal { display: none; }
		.tasks-node, .tasks-accent-dot { animation: none; opacity: 0.7; }
		.tasks-orbital { animation: none; }
	}
</style>
