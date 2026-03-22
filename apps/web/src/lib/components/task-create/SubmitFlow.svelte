<script lang="ts">
	let {
		submitting,
		submitStep,
		submitError,
	}: {
		submitting: boolean;
		submitStep: string;
		submitError: string | null;
	} = $props();
</script>

{#if submitting}
	<div class="glass p-5 ani">
		<div class="flex items-center gap-3">
			<div class="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin shrink-0"></div>
			<div class="flex flex-col gap-0.5">
				<span class="text-sm font-medium text-text-200">Submitting Task</span>
				<span class="text-xs text-accent font-data">{submitStep}</span>
			</div>
		</div>

		<!-- Progress bar -->
		<div class="mt-3 h-1 bg-surface-2 rounded-full overflow-hidden">
			<div class="h-full bg-accent rounded-full transition-all duration-500 pulse-soft"
				style="width: {submitStep.includes('IPFS') ? '20%'
					: submitStep.includes('Approv') ? '40%'
					: submitStep.includes('Post') ? '70%'
					: submitStep.includes('Confirm') ? '90%'
					: '50%'}"
			></div>
		</div>
	</div>
{/if}

{#if submitError}
	<div class="glass p-4 ani" style="border-color: rgba(251,113,133,0.3)">
		<div class="flex items-start gap-3">
			<span class="text-rose-400 text-sm shrink-0">!</span>
			<div class="flex flex-col gap-1">
				<span class="text-sm font-medium text-rose-400">Submission Failed</span>
				<p class="text-xs text-text-dim leading-relaxed">{submitError}</p>
			</div>
		</div>
	</div>
{/if}
