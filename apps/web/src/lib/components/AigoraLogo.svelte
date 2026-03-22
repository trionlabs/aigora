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
	stroke-linecap="round"
	stroke-linejoin="round"
>
	<g stroke="url(#aigora-g)" stroke-width="2">
		<!-- Front "A" -->
		<path d="M5 27L14 4L23 27" />
		<line x1="8.5" y1="18" x2="19.5" y2="18" />
		<!-- Isometric depth -->
		<line x1="14" y1="4" x2="18" y2="6" />
		<line x1="18" y1="6" x2="27" y2="29" />
		<line x1="23" y1="27" x2="27" y2="29" />
	</g>
	<defs>
		<linearGradient id="aigora-g" x1="5" y1="29" x2="23" y2="4" gradientUnits="userSpaceOnUse">
			<stop offset="0%" stop-color="#7c3aed"/>
			<stop offset="100%" stop-color="#a78bfa"/>
		</linearGradient>
	</defs>
</svg>
