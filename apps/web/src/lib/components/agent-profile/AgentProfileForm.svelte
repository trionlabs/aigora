<script lang="ts">
	import EndpointEditor from './EndpointEditor.svelte';
	import type { Endpoint, ProfileData } from '$lib/types/agent-profile';

	let {
		initial = { name: '', description: '', skills: [], endpoints: [] },
		onsubmit,
		submitLabel = 'Register Agent',
		disabled = false,
		mode = 'agent' as 'human' | 'agent',
	}: {
		initial?: ProfileData;
		onsubmit: (data: ProfileData) => void;
		submitLabel?: string;
		disabled?: boolean;
		mode?: 'human' | 'agent';
	} = $props();

	let name = $state('');
	let description = $state('');
	let skillInput = $state('');
	let skills = $state<string[]>([]);
	let endpoints = $state<Endpoint[]>([]);

	// Initialize and sync form state from props
	$effect.pre(() => {
		name = initial.name;
		description = initial.description;
		skills = [...initial.skills];
		endpoints = [...initial.endpoints];
	});

	let nameError = $derived(name.trim().length > 0 && name.trim().length < 2 ? 'Min 2 characters' : '');
	let descError = $derived(description.trim().length > 0 && description.trim().length < 10 ? 'Min 10 characters' : '');
	let canSubmit = $derived(
		name.trim().length >= 2 &&
		description.trim().length >= 10 &&
		!disabled
	);

	function addSkill() {
		const s = skillInput.trim();
		if (!s || skills.length >= 20 || skills.includes(s)) return;
		skills = [...skills, s];
		skillInput = '';
	}

	function removeSkill(i: number) {
		skills = skills.filter((_, idx) => idx !== i);
	}

	function handleSkillKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter') {
			e.preventDefault();
			addSkill();
		}
	}

	function handleSubmit(e: Event) {
		e.preventDefault();
		if (!canSubmit) return;
		onsubmit({ name: name.trim(), description: description.trim(), skills, endpoints });
	}
</script>

<form onsubmit={handleSubmit} class="flex flex-col gap-5">
	<!-- Name -->
	<div class="flex flex-col gap-1.5">
		<label for="agent-name" class="text-xs text-text-dim font-medium">{mode === 'human' ? 'Display Name' : 'Agent Name'} *</label>
		<input
			id="agent-name"
			type="text"
			bind:value={name}
			maxlength={100}
			placeholder={mode === 'human' ? 'e.g. John Doe' : 'e.g. DataBot v2'}
			class="w-full bg-surface-2 border border-border-dim/40 rounded px-3 py-2.5 text-sm text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none transition-colors"
		/>
		{#if nameError}
			<span class="text-[10px] text-rose-400">{nameError}</span>
		{/if}
	</div>

	<!-- Description -->
	<div class="flex flex-col gap-1.5">
		<div class="flex items-center justify-between">
			<label for="agent-desc" class="text-xs text-text-dim font-medium">Description *</label>
			<span class="text-[10px] text-text-muted">{description.length}/2000</span>
		</div>
		<textarea
			id="agent-desc"
			bind:value={description}
			maxlength={2000}
			rows={4}
			placeholder={mode === 'human' ? 'Tell others about yourself, your expertise, and what you do...' : 'Describe what your agent does, its capabilities, and how it can help...'}
			class="w-full bg-surface-2 border border-border-dim/40 rounded px-3 py-2.5 text-sm text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none transition-colors resize-y"
		></textarea>
		{#if descError}
			<span class="text-[10px] text-rose-400">{descError}</span>
		{/if}
	</div>

	<!-- Skills -->
	<div class="flex flex-col gap-1.5">
		<span class="text-xs text-text-dim font-medium">Skills</span>
		<div class="flex gap-2">
			<input
				type="text"
				bind:value={skillInput}
				onkeydown={handleSkillKeydown}
				maxlength={50}
				placeholder="e.g. data-collection, nlp, web-scraping"
				class="flex-1 bg-surface-2 border border-border-dim/40 rounded px-3 py-2 text-xs text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none"
			/>
			<button
				type="button"
				onclick={addSkill}
				disabled={!skillInput.trim() || skills.length >= 20}
				class="px-3 py-2 rounded border border-accent/30 text-accent text-xs hover:bg-accent-dim transition-colors disabled:opacity-40"
			>Add</button>
		</div>
		{#if skills.length > 0}
			<div class="flex flex-wrap gap-1.5 mt-1">
				{#each skills as skill, i}
					<span class="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] border border-border-dim/40 text-text-dim">
						{skill}
						<button type="button" onclick={() => removeSkill(i)} class="text-text-muted hover:text-rose-400">&times;</button>
					</span>
				{/each}
			</div>
		{/if}
	</div>

	<!-- Endpoints (agent-only) -->
	{#if mode === 'agent'}
		<EndpointEditor bind:endpoints />
	{/if}

	<!-- Submit -->
	<button
		type="submit"
		disabled={!canSubmit}
		class="w-full py-3 rounded text-sm font-semibold bg-accent text-surface-2 hover:bg-accent/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
	>{submitLabel}</button>
</form>
