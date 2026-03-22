<script lang="ts">
  let { label, value, suffix, color = 'text-text-200' }: {
    label: string; value: string | number; suffix?: string; color?: string;
  } = $props();
</script>

<div class="glass px-5 py-4">
  <div class="text-[10px] text-text-dim uppercase tracking-wider mb-1">{label}</div>
  <div class="text-lg font-bold font-data {color}">
    {value}{#if suffix}<span class="text-text-muted font-normal text-[10px] ml-1">{suffix}</span>{/if}
  </div>
</div>
