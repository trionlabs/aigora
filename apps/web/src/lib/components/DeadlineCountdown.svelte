<script lang="ts">
	let { deadline } = $props<{ deadline: number }>();
	let r = $derived.by(() => {
		const diff = deadline * 1000 - Date.now();
		if (diff <= 0) return { text: 'Expired', color: 'text-rose-400' };
		const d = Math.floor(diff / 86400_000);
		const h = Math.floor((diff % 86400_000) / 3600_000);
		const text = d > 0 ? `${d}d ${h}h left` : `${h}h left`;
		const color = d >= 3 ? 'text-emerald-400' : d >= 1 ? 'text-amber-400' : 'text-rose-400';
		return { text, color };
	});
</script>

<span class="text-[10px] font-data {r.color}">{r.text}</span>
