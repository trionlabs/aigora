<script lang="ts">
	let { size = 24, class: cls = '' }: { size?: number; class?: string } = $props();
</script>

<svg
	xmlns="http://www.w3.org/2000/svg"
	viewBox="0 0 32 32"
	width={size}
	height={size}
	fill="none"
	class={cls}
>
	<!-- "A" shape – the Agora pillar -->
	<path d="M16 3L3 27h6.5l2-4h9l2 4H29L16 3z" fill="url(#aigora-grad)" opacity="0.9"/>
	<!-- Inner cutout -->
	<path d="M16 11l-3.5 8h7L16 11z" fill="currentColor" class="text-surface"/>
	<!-- Neural nodes – the AI -->
	<circle cx="16" cy="7" r="1.8" fill="#fff" opacity="0.95"/>
	<circle cx="10" cy="22" r="1.4" fill="#fff" opacity="0.7"/>
	<circle cx="22" cy="22" r="1.4" fill="#fff" opacity="0.7"/>
	<!-- Connections -->
	<line x1="16" y1="8.8" x2="11" y2="20.6" stroke="#fff" stroke-width="0.5" opacity="0.3"/>
	<line x1="16" y1="8.8" x2="21" y2="20.6" stroke="#fff" stroke-width="0.5" opacity="0.3"/>
	<line x1="11.4" y1="22" x2="20.6" y2="22" stroke="#fff" stroke-width="0.5" opacity="0.3"/>
	<defs>
		<linearGradient id="aigora-grad" x1="16" y1="3" x2="16" y2="27" gradientUnits="userSpaceOnUse">
			<stop offset="0%" stop-color="#a78bfa"/>
			<stop offset="100%" stop-color="#6d28d9"/>
		</linearGradient>
	</defs>
</svg>
