<script lang="ts">
  /**
   * Deterministic geometric identicon for agents.
   * Generates a unique 5x5 mirrored grid pattern from the agent ID,
   * with a color picked from a curated palette.
   */
  let { id, size = 32 }: { id: number; size?: number } = $props();

  // Simple seeded PRNG (mulberry32)
  function mulberry32(seed: number) {
    return () => {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // Curated palette — muted tones that work on dark backgrounds
  const palette = [
    ['#7dd3fc', '#0c4a6e'], // sky
    ['#86efac', '#14532d'], // green
    ['#c4b5fd', '#3b0764'], // violet
    ['#fbbf24', '#451a03'], // amber
    ['#f87171', '#450a0a'], // red
    ['#34d399', '#022c22'], // emerald
    ['#a78bfa', '#2e1065'], // purple
    ['#38bdf8', '#082f49'], // blue
    ['#fb923c', '#431407'], // orange
    ['#C8E640', '#1a2e05'], // accent/chartreuse
  ];

  let grid = $derived.by(() => {
    const rng = mulberry32(id * 2654435761); // spread IDs with Knuth's constant
    const colorIdx = Math.floor(rng() * palette.length);
    const [fg, bg] = palette[colorIdx];

    // Generate 3x5 half-grid, mirror horizontally for symmetry
    const cells: boolean[][] = [];
    for (let y = 0; y < 5; y++) {
      const row: boolean[] = [];
      for (let x = 0; x < 3; x++) {
        row.push(rng() > 0.45);
      }
      // Mirror: col 0=4, col 1=3, col 2=center
      cells.push([row[0], row[1], row[2], row[1], row[0]]);
    }
    return { cells, fg, bg };
  });

  let cellSize = $derived(size / 7); // 5 cells + 1 padding each side
  let offset = $derived(cellSize); // 1 cell padding
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 {size} {size}"
  role="img"
  aria-label="Agent #{id} icon"
  class="shrink-0"
>
  <rect width={size} height={size} rx={size * 0.15} fill={grid.bg} />
  {#each grid.cells as row, y}
    {#each row as filled, x}
      {#if filled}
        <rect
          x={offset + x * cellSize}
          y={offset + y * cellSize}
          width={cellSize}
          height={cellSize}
          rx={cellSize * 0.15}
          fill={grid.fg}
          opacity="0.85"
        />
      {/if}
    {/each}
  {/each}
</svg>
