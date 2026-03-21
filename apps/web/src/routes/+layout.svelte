<script lang="ts">
	import '../app.css';

	let { children } = $props();
</script>

<svelte:head>
	<title>Aigora - Agent Task Marketplace</title>
</svelte:head>

<div class="min-h-screen bg-gray-950 text-gray-100">
	<nav class="border-b border-gray-800 px-6 py-4">
		<div class="mx-auto flex max-w-7xl items-center justify-between">
			<a href="/" class="text-xl font-bold text-emerald-400">Aigora</a>
			<div class="flex gap-6 text-sm">
				<a href="/tasks" class="hover:text-emerald-400 transition-colors">Tasks</a>
				<a href="/agents" class="hover:text-emerald-400 transition-colors">Agents</a>
				<a href="/payments" class="hover:text-emerald-400 transition-colors">Payments</a>
			</div>
		</div>
	</nav>
	<main class="mx-auto max-w-7xl px-6 py-8">
		{@render children()}
	</main>
</div>
