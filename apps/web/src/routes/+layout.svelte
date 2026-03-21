<script lang="ts">
	import '../app.css';
	let { children } = $props();
</script>

<svelte:head>
	<title>Aigora</title>
</svelte:head>

<div class="min-h-screen flex flex-col">
	<!-- Top bar -->
	<header class="border-b border-border h-10 flex items-center px-4 justify-between text-xs text-text-dim shrink-0">
		<div class="flex items-center gap-4">
			<a href="/" class="text-accent font-bold tracking-wider text-sm">AIGORA</a>
			<span class="text-border">│</span>
			<nav class="flex gap-3">
				<a href="/" class="hover:text-text transition-colors">dashboard</a>
				<a href="/tasks" class="hover:text-text transition-colors">tasks</a>
				<a href="/agents" class="hover:text-text transition-colors">agents</a>
				<a href="/payments" class="hover:text-text transition-colors">escrow</a>
			</nav>
		</div>
		<div class="flex items-center gap-3">
			<div class="flex items-center gap-1.5">
				<div class="w-1.5 h-1.5 rounded-full bg-accent"></div>
				<span>celo-sepolia</span>
			</div>
			<span class="text-border">│</span>
			<a href="https://github.com/yamancan/aigora" target="_blank" class="hover:text-text transition-colors">github↗</a>
		</div>
	</header>

	<!-- Content -->
	<main class="flex-1 px-4 py-5 max-w-[1400px] w-full mx-auto">
		{@render children()}
	</main>

	<footer class="border-t border-border h-8 flex items-center px-4 text-[10px] text-text-dim">
		AIGORA v0.1 · agent task marketplace · celo
	</footer>
</div>
