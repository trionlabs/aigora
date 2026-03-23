<!-- Reputation Gauge: circular progress ring + inner metric bars -->
<svg viewBox="0 0 240 240" class="w-full max-w-[240px] mx-auto" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Reputation gauge">
	<!-- Track circle -->
	<circle cx="120" cy="100" r="55" class="gauge-track" />

	<!-- Animated arc (70% fill) — circumference = 2π×55 ≈ 345.6 -->
	<circle cx="120" cy="100" r="55" class="gauge-fill"
		transform="rotate(-90 120 100)"
		stroke-dasharray="345.6"
		stroke-dashoffset="345.6">
		<animate attributeName="stroke-dashoffset" from="345.6" to="103.7" dur="2s" fill="freeze" begin="0.3s" calcMode="spline" keySplines="0.4 0 0.2 1" />
	</circle>

	<!-- Inner metric bars (Quality, Timeliness, Accuracy) -->
	<!-- Quality bar — 80% -->
	<rect x="100" y="82" width="0" height="4" rx="2" class="bar-bg" />
	<rect x="100" y="82" width="0" height="4" rx="2" class="bar-fill" style="--fill: 32px">
		<animate attributeName="width" from="0" to="32" dur="1.2s" fill="freeze" begin="0.8s" calcMode="spline" keySplines="0.4 0 0.2 1" />
	</rect>
	<text x="96" y="86" class="bar-label" text-anchor="end">Q</text>

	<!-- Timeliness bar — 65% -->
	<rect x="100" y="96" width="0" height="4" rx="2" class="bar-bg" />
	<rect x="100" y="96" width="0" height="4" rx="2" class="bar-fill" style="--fill: 26px">
		<animate attributeName="width" from="0" to="26" dur="1.2s" fill="freeze" begin="1.1s" calcMode="spline" keySplines="0.4 0 0.2 1" />
	</rect>
	<text x="96" y="100" class="bar-label" text-anchor="end">T</text>

	<!-- Accuracy bar — 90% -->
	<rect x="100" y="110" width="0" height="4" rx="2" class="bar-bg" />
	<rect x="100" y="110" width="0" height="4" rx="2" class="bar-fill" style="--fill: 36px">
		<animate attributeName="width" from="0" to="36" dur="1.2s" fill="freeze" begin="1.4s" calcMode="spline" keySplines="0.4 0 0.2 1" />
	</rect>
	<text x="96" y="114" class="bar-label" text-anchor="end">A</text>

	<!-- Center label -->
	<text x="120" y="76" class="gauge-label">REP</text>

	<!-- Orbiting star dots -->
	<circle r="2" class="orbit-dot">
		<animateMotion dur="6s" repeatCount="indefinite" path="M120,100 m-60,0 a60,60 0 1,1 120,0 a60,60 0 1,1 -120,0" />
	</circle>
	<circle r="1.5" class="orbit-dot" style="opacity: 0.5">
		<animateMotion dur="6s" repeatCount="indefinite" begin="2s" path="M120,100 m-60,0 a60,60 0 1,1 120,0 a60,60 0 1,1 -120,0" />
	</circle>
	<circle r="1.5" class="orbit-dot" style="opacity: 0.35">
		<animateMotion dur="6s" repeatCount="indefinite" begin="4s" path="M120,100 m-60,0 a60,60 0 1,1 120,0 a60,60 0 1,1 -120,0" />
	</circle>

	<!-- Sublabels under bars -->
	<text x="120" y="135" class="scene-sublabel">Quality · Time · Accuracy</text>
</svg>

<style>
	.gauge-track {
		fill: none;
		stroke: rgba(200, 230, 64, 0.08);
		stroke-width: 5;
	}
	.gauge-fill {
		fill: none;
		stroke: rgba(200, 230, 64, 0.45);
		stroke-width: 5;
		stroke-linecap: round;
	}
	.gauge-label {
		fill: rgba(200, 230, 64, 0.7);
		font-size: 9px;
		font-weight: 700;
		font-family: var(--font-mono);
		text-anchor: middle;
	}
	.bar-bg {
		fill: rgba(200, 230, 64, 0.06);
		width: 40px;
	}
	.bar-fill {
		fill: rgba(200, 230, 64, 0.35);
	}
	.bar-label {
		fill: rgba(200, 230, 64, 0.5);
		font-size: 7px;
		font-weight: 700;
		font-family: var(--font-mono);
	}
	.orbit-dot {
		fill: rgba(200, 230, 64, 0.7);
	}
	.scene-sublabel {
		fill: rgba(200, 230, 64, 0.3);
		font-size: 7px;
		font-weight: 600;
		font-family: var(--font-sans);
		text-anchor: middle;
	}

	@media (prefers-reduced-motion: reduce) {
		.gauge-fill { stroke-dashoffset: 103.7; }
		.gauge-fill animate,
		.bar-fill animate,
		.orbit-dot animateMotion { display: none; }
		.bar-fill { animation: none; width: var(--fill); }
		.orbit-dot { display: none; }
	}
</style>
