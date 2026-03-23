<script lang="ts">
	import { Motion } from 'svelte-motion';

	interface Step {
		label: string;
		description?: string;
		icon?: any;
	}

	let { steps, activeStep = -1, title = '' }: { steps: Step[]; activeStep?: number; title?: string } = $props();
</script>

{#if title}
	<div class="flex items-center gap-2 mb-3">
		<span class="text-[9px] font-bold uppercase tracking-[0.12em] text-text-muted/50">{title}</span>
		<div class="h-px flex-1 bg-white/[0.04]"></div>
	</div>
{/if}

<div class="relative pl-0.5">
	{#each steps as step, i}
		{@const isActive = i === activeStep}
		{@const isPast = activeStep >= 0 && i < activeStep}
		{@const isDone = isPast || (activeStep >= 0 && i <= activeStep)}

		<Motion
			let:motion
			initial={{ opacity: 0, x: 10 }}
			animate={{ opacity: 1, x: 0 }}
			transition={{ duration: 0.35, delay: i * 0.07 + 0.1 }}
		>
			<div use:motion class="flex gap-2.5 group">
				<!-- Timeline column -->
				<div class="flex flex-col items-center shrink-0 w-5">
					<!-- Node -->
					<div class="relative flex items-center justify-center w-5 h-5 rounded-full transition-all duration-300
						{isActive
							? 'bg-accent/15 ring-1 ring-accent/40'
							: isPast
								? 'bg-accent/8 ring-1 ring-accent/15'
								: 'bg-white/[0.03] ring-1 ring-white/[0.08]'}">
						{#if step.icon}
							<step.icon size={9} strokeWidth={2}
								class="transition-colors {isActive ? 'text-accent' : isPast ? 'text-accent/50' : 'text-text-muted/40'}" />
						{:else}
							<span class="text-[8px] font-bold font-data transition-colors
								{isActive ? 'text-accent' : isPast ? 'text-accent/50' : 'text-text-muted/40'}">
								{i + 1}
							</span>
						{/if}
						{#if isActive}
							<div class="absolute inset-0 rounded-full ring-1 ring-accent/20 animate-[pulse-soft_2.5s_ease-in-out_infinite]"></div>
						{/if}
					</div>
					<!-- Connector -->
					{#if i < steps.length - 1}
						<div class="w-px min-h-3 flex-1 transition-colors duration-300
							{isPast ? 'bg-gradient-to-b from-accent/25 to-accent/10' : 'bg-white/[0.05]'}"></div>
					{/if}
				</div>

				<!-- Content -->
				<div class="pb-3 pt-0.5 {i === steps.length - 1 ? 'pb-0' : ''}">
					<span class="text-[10px] font-semibold leading-tight block transition-colors
						{isActive ? 'text-accent' : isPast ? 'text-text-200' : 'text-text-dim/80'}">
						{step.label}
					</span>
					{#if step.description}
						<span class="text-[9px] text-text-muted/60 leading-snug mt-0.5 block">{step.description}</span>
					{/if}
				</div>
			</div>
		</Motion>
	{/each}
</div>
