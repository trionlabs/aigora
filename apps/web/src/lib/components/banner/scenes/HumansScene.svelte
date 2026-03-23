<!-- Identity Verify: Scanning badge with hexagonal data fragments -->
<svg viewBox="0 0 240 240" class="w-full max-w-[240px] mx-auto" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Identity verification process">
	<defs>
		<clipPath id="humans-badge-clip">
			<circle cx="120" cy="110" r="50" />
		</clipPath>
	</defs>

	<!-- Badge outline with pulse -->
	<circle cx="120" cy="110" r="50" class="humans-badge" />
	<circle cx="120" cy="110" r="50" class="humans-badge-pulse" />

	<!-- Human silhouette inside badge -->
	<g clip-path="url(#humans-badge-clip)">
		<!-- Head -->
		<circle cx="120" cy="95" r="12" class="humans-silhouette" />
		<!-- Body arc -->
		<ellipse cx="120" cy="140" rx="22" ry="18" class="humans-silhouette" />
	</g>

	<!-- Scan line sweeping through badge -->
	<rect x="70" y="60" width="100" height="2" rx="1" class="humans-scan" />

	<!-- Checkmark (appears after scan) -->
	<g class="humans-check">
		<circle cx="150" cy="75" r="10" class="humans-check-bg" />
		<polyline points="144,75 148,79 156,71" class="humans-check-mark" />
	</g>

	<!-- Hexagonal data fragments around the badge -->
	<polygon points="50,80 56,76 62,80 62,88 56,92 50,88" class="humans-hex humans-hex-1" />
	<polygon points="178,80 184,76 190,80 190,88 184,92 178,88" class="humans-hex humans-hex-2" />
	<polygon points="55,140 61,136 67,140 67,148 61,152 55,148" class="humans-hex humans-hex-3" />
	<polygon points="173,140 179,136 185,140 185,148 179,152 173,148" class="humans-hex humans-hex-4" />
	<polygon points="85,175 91,171 97,175 97,183 91,187 85,183" class="humans-hex humans-hex-5" />
	<polygon points="143,175 149,171 155,175 155,183 149,187 143,183" class="humans-hex humans-hex-6" />

	<!-- "ID" label below badge -->
	<text x="120" y="200" class="humans-id-label">VERIFY</text>

	<!-- Decorative dots -->
	<circle cx="40" cy="50" r="1.5" class="humans-dot" style="animation-delay: 0.3s" />
	<circle cx="200" cy="50" r="1.5" class="humans-dot" style="animation-delay: 1s" />
	<circle cx="30" cy="170" r="1.5" class="humans-dot" style="animation-delay: 1.7s" />
	<circle cx="210" cy="170" r="1.5" class="humans-dot" style="animation-delay: 2.2s" />
</svg>

<style>
	.humans-badge {
		fill: rgba(200, 230, 64, 0.06);
		stroke: rgba(200, 230, 64, 0.2);
		stroke-width: 1;
	}
	.humans-badge-pulse {
		fill: none;
		stroke: rgba(200, 230, 64, 0.15);
		stroke-width: 1.5;
		animation: bannerPulse 3s ease-in-out infinite;
	}
	.humans-silhouette {
		fill: rgba(200, 230, 64, 0.1);
		stroke: rgba(200, 230, 64, 0.25);
		stroke-width: 0.75;
	}

	/* Scan line */
	.humans-scan {
		fill: rgba(200, 230, 64, 0.5);
		animation: humansScan 3.5s ease-in-out infinite;
	}
	@keyframes humansScan {
		0%, 100% { transform: translateY(-50px); opacity: 0; }
		5%       { opacity: 1; }
		45%      { opacity: 1; }
		50%      { transform: translateY(50px); opacity: 0; }
		100%     { opacity: 0; }
	}

	/* Checkmark appears after scan completes */
	.humans-check {
		opacity: 0;
		animation: humansCheckIn 3.5s ease-in-out infinite;
	}
	@keyframes humansCheckIn {
		0%, 48%  { opacity: 0; transform: scale(0.5); }
		55%      { opacity: 1; transform: scale(1.1); }
		60%, 90% { opacity: 1; transform: scale(1); }
		100%     { opacity: 0; transform: scale(1); }
	}
	.humans-check-bg {
		fill: rgba(200, 230, 64, 0.12);
		stroke: rgba(200, 230, 64, 0.4);
		stroke-width: 0.75;
	}
	.humans-check-mark {
		fill: none;
		stroke: rgba(200, 230, 64, 0.7);
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	/* Hexagons */
	.humans-hex {
		fill: rgba(200, 230, 64, 0.06);
		stroke: rgba(200, 230, 64, 0.2);
		stroke-width: 0.5;
		opacity: 0;
		animation: humansHexIn 3.5s ease-in-out infinite;
	}
	.humans-hex-1 { animation-delay: 0.3s; }
	.humans-hex-2 { animation-delay: 0.5s; }
	.humans-hex-3 { animation-delay: 0.7s; }
	.humans-hex-4 { animation-delay: 0.9s; }
	.humans-hex-5 { animation-delay: 1.1s; }
	.humans-hex-6 { animation-delay: 1.3s; }

	@keyframes humansHexIn {
		0%, 15%  { opacity: 0; transform: scale(0.8); }
		25%, 85% { opacity: 1; transform: scale(1); }
		95%, 100% { opacity: 0; transform: scale(0.8); }
	}

	.humans-id-label {
		fill: rgba(200, 230, 64, 0.4);
		font-size: 9px;
		font-weight: 700;
		font-family: var(--font-mono);
		text-anchor: middle;
		letter-spacing: 0.15em;
	}

	.humans-dot {
		fill: rgba(200, 230, 64, 0.2);
		animation: bannerPulse 3s ease-in-out infinite;
	}

	@media (prefers-reduced-motion: reduce) {
		.humans-scan { animation: none; opacity: 0; }
		.humans-check { animation: none; opacity: 1; }
		.humans-badge-pulse { animation: none; opacity: 0.6; }
		.humans-hex { animation: none; opacity: 0.7; }
		.humans-dot { animation: none; opacity: 0.2; }
	}
</style>
