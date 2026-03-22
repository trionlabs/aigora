<script lang="ts">
	import { page } from '$app/state';
	import { AlertTriangle, ArrowLeft, Home } from 'lucide-svelte';
</script>

<div class="flex flex-col items-center justify-center min-h-[60vh] px-4 ani">
	<div class="glass p-8 sm:p-12 max-w-md w-full text-center">
		<div class="flex justify-center mb-5">
			<div class="w-14 h-14 rounded-full flex items-center justify-center bg-rose-400/10 border border-rose-400/20">
				<AlertTriangle size={28} class="text-rose-400" />
			</div>
		</div>

		<div class="text-4xl font-bold text-white font-data mb-2">
			{page.status}
		</div>

		<p class="text-sm text-text-dim mb-6">
			{#if page.status === 404}
				This page doesn't exist or has been moved.
			{:else if page.status === 500}
				Something went wrong on our end. Please try again.
			{:else if page.error?.message}
				{page.error.message}
			{:else}
				An unexpected error occurred.
			{/if}
		</p>

		<div class="flex items-center justify-center gap-3">
			<button
				onclick={() => history.back()}
				class="flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-border-dim/40 text-xs text-text-dim hover:text-white hover:border-border-glow transition-colors"
			>
				<ArrowLeft size={14} />
				Go back
			</button>
			<a
				href="/"
				class="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-accent text-surface font-semibold text-xs hover:brightness-110 transition-all"
			>
				<Home size={14} />
				Home
			</a>
		</div>
	</div>
</div>
