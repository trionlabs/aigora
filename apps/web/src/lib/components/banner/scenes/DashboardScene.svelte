<!-- Activity Pulse: Dashboard dial with heartbeat line and metric bars -->
<svg viewBox="0 0 240 240" class="w-full max-w-[240px] mx-auto" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Dashboard activity metrics">
	<!-- Center circle with pulse -->
	<circle cx="120" cy="110" r="40" class="dash-ring" />
	<circle cx="120" cy="110" r="40" class="dash-ring-pulse" />

	<!-- Heartbeat polyline through center -->
	<polyline
		points="80,110 95,110 102,110 108,95 114,125 120,100 126,115 132,108 138,110 145,110 160,110"
		class="dash-heartbeat"
	/>

	<!-- "HUB" center text -->
	<text x="120" y="137" class="dash-hub-label">HUB</text>

	<!-- Top metric: ACT -->
	<g class="dash-metric dash-metric-1">
		<text x="120" y="42" class="dash-metric-label">ACT</text>
		<rect x="100" y="45" width="40" height="4" rx="2" class="dash-bar-bg" />
		<rect x="100" y="45" width="0" height="4" rx="2" class="dash-bar-fill" style="--fill: 32px" />
	</g>

	<!-- Right metric: EARN -->
	<g class="dash-metric dash-metric-2">
		<text x="192" y="107" class="dash-metric-label">EARN</text>
		<rect x="175" y="110" width="4" height="35" rx="2" class="dash-bar-bg dash-bar-v" />
		<rect x="175" y="131" width="4" height="0" rx="2" class="dash-bar-fill dash-bar-v-fill" style="--vfill: 14px" />
	</g>

	<!-- Bottom metric: SPEND -->
	<g class="dash-metric dash-metric-3">
		<text x="120" y="190" class="dash-metric-label">SPEND</text>
		<rect x="100" y="193" width="40" height="4" rx="2" class="dash-bar-bg" />
		<rect x="100" y="193" width="0" height="4" rx="2" class="dash-bar-fill" style="--fill: 16px" />
	</g>

	<!-- Left metric: LOCK -->
	<g class="dash-metric dash-metric-4">
		<text x="48" y="107" class="dash-metric-label">LOCK</text>
		<rect x="61" y="110" width="4" height="35" rx="2" class="dash-bar-bg dash-bar-v" />
		<rect x="61" y="128" width="4" height="0" rx="2" class="dash-bar-fill dash-bar-v-fill" style="--vfill: 17px" />
	</g>

	<!-- Decorative corner dots -->
	<circle cx="45" cy="45" r="1.5" class="dash-dot" style="animation-delay: 0.4s" />
	<circle cx="195" cy="45" r="1.5" class="dash-dot" style="animation-delay: 1.1s" />
	<circle cx="45" cy="195" r="1.5" class="dash-dot" style="animation-delay: 1.8s" />
	<circle cx="195" cy="195" r="1.5" class="dash-dot" style="animation-delay: 2.3s" />
</svg>

<style>
	.dash-ring {
		fill: rgba(200, 230, 64, 0.06);
		stroke: rgba(200, 230, 64, 0.2);
		stroke-width: 1;
	}
	.dash-ring-pulse {
		fill: none;
		stroke: rgba(200, 230, 64, 0.15);
		stroke-width: 1.5;
		animation: bannerPulse 3s ease-in-out infinite;
	}

	/* Heartbeat line drawing animation */
	.dash-heartbeat {
		fill: none;
		stroke: rgba(200, 230, 64, 0.6);
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-dasharray: 120;
		stroke-dashoffset: 120;
		animation: dashDraw 2.5s ease-in-out infinite;
	}
	@keyframes dashDraw {
		0%       { stroke-dashoffset: 120; }
		40%, 70% { stroke-dashoffset: 0; }
		100%     { stroke-dashoffset: -120; }
	}

	.dash-hub-label {
		fill: rgba(200, 230, 64, 0.5);
		font-size: 8px;
		font-weight: 700;
		font-family: var(--font-mono);
		text-anchor: middle;
		letter-spacing: 0.12em;
	}

	/* Metric labels */
	.dash-metric-label {
		fill: rgba(200, 230, 64, 0.4);
		font-size: 7px;
		font-weight: 700;
		font-family: var(--font-mono);
		text-anchor: middle;
		letter-spacing: 0.1em;
	}

	/* Bar backgrounds */
	.dash-bar-bg {
		fill: rgba(200, 230, 64, 0.06);
		stroke: rgba(200, 230, 64, 0.1);
		stroke-width: 0.5;
	}

	/* Horizontal bar fill */
	.dash-bar-fill {
		fill: rgba(200, 230, 64, 0.35);
		animation: dashBarH 2s ease-out forwards;
	}
	.dash-metric-1 .dash-bar-fill { animation-delay: 0.3s; }
	.dash-metric-3 .dash-bar-fill { animation-delay: 0.9s; }

	@keyframes dashBarH {
		from { width: 0; }
		to   { width: var(--fill, 24px); }
	}

	/* Vertical bar fill (grows upward by adjusting height + y) */
	.dash-bar-v-fill {
		fill: rgba(200, 230, 64, 0.35);
		animation: dashBarV 2s ease-out forwards;
	}
	.dash-metric-2 .dash-bar-v-fill { animation-delay: 0.6s; }
	.dash-metric-4 .dash-bar-v-fill { animation-delay: 1.2s; }

	@keyframes dashBarV {
		from { height: 0; }
		to   { height: var(--vfill, 14px); }
	}

	/* Staggered metric fade-in */
	.dash-metric {
		opacity: 0;
		animation: dashMetricIn 0.6s ease-out forwards;
	}
	.dash-metric-1 { animation-delay: 0.2s; }
	.dash-metric-2 { animation-delay: 0.5s; }
	.dash-metric-3 { animation-delay: 0.8s; }
	.dash-metric-4 { animation-delay: 1.1s; }

	@keyframes dashMetricIn {
		from { opacity: 0; transform: scale(0.9); }
		to   { opacity: 1; transform: scale(1); }
	}

	.dash-dot {
		fill: rgba(200, 230, 64, 0.2);
		animation: bannerPulse 3s ease-in-out infinite;
	}

	@media (prefers-reduced-motion: reduce) {
		.dash-heartbeat { animation: none; stroke-dashoffset: 0; }
		.dash-ring-pulse { animation: none; opacity: 0.6; }
		.dash-metric { animation: none; opacity: 1; }
		.dash-bar-fill { animation: none; width: var(--fill, 24px); }
		.dash-bar-v-fill { animation: none; height: var(--vfill, 14px); }
		.dash-dot { animation: none; opacity: 0.2; }
	}
</style>
