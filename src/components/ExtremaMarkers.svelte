<svelte:options namespace="svg" />

<script>
  let { high, low, highX, highY, lowX, lowY, width, bottom } = $props();
  const labelWidth = (s) => Math.min(width - 12, s.length * 6.2 + 14);
  const left = (x, w) => Math.max(6, Math.min(width - w - 6, x - w / 2));
  const top = (y, above) => Math.max(1, Math.min(bottom - 19, above ? y - 22 : y + 5));
  const hi = $derived("Tertinggi " + high);
  const lo = $derived("Terendah " + low);
  const same = $derived(highY === lowY);
</script>

<g class="markers" pointer-events="none" aria-hidden="true">
  {#each (same ? [[hi, highX, highY, true, "#30D158"]] : [[hi, highX, highY, true, "#30D158"], [lo, lowX, lowY, false, "#FF6961"]]) as [text, x, y, above, color]}
    {@const w = labelWidth(text)}
    {@const lx = left(x, w)}
    {@const ly = top(y, above)}
    <circle class="mo-pop" style="--wait:.55s" cx={x} cy={y} r="4" fill={color} stroke="#1C1C1E" stroke-width="1.5" />
    <text class="lb" style="--iy:{above ? 6 : -6}px" x={lx + w / 2} y={ly + 12.5} text-anchor="middle" fill={color} font-size="10.5" font-weight="600" stroke="#1C1C1E" stroke-width="3" stroke-linejoin="round" paint-order="stroke">{text}</text>
  {/each}
</g>

<style>
  .lb { animation: mo-in .4s var(--mo-out) .65s backwards; }
</style>
