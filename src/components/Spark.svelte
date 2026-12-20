<script>
  // Garis mini dari deret angka (tanpa sumbu).
  let { v = [], w = 72, h = 26, tone = null, split = false } = $props();
  const uid = Math.random().toString(36).slice(2, 10);
  const base = $derived.by(() => {
    if (!v.length) return h / 2;
    const mn = Math.min(...v), mx = Math.max(...v);
    return 2 + (1 - (v[0] - mn) / (mx - mn || 1)) * (h - 4);
  });
  const d = $derived.by(() => {
    if (v.length < 2) return null;
    const mn = Math.min(...v), mx = Math.max(...v), rg = mx - mn || 1;
    return v.map((y, i) => (i ? "L" : "M") + ((i / (v.length - 1)) * w).toFixed(1) + " " + (2 + (1 - (y - mn) / rg) * (h - 4)).toFixed(1)).join(" ");
  });
  const up = $derived(tone != null ? tone : v.length > 1 && v[v.length - 1] >= v[0]);
</script>

{#if d}<svg class="spk" width={w} height={h} viewBox="0 0 {w} {h}" aria-hidden="true">
  {#if split}
    <defs>
      <clipPath id="sp-up-{uid}"><rect width={w} height={base} /></clipPath>
      <clipPath id="sp-dn-{uid}"><rect y={base} width={w} height={h - base} /></clipPath>
    </defs>
    <line x1="0" x2={w} y1={base} y2={base} stroke="currentColor" opacity=".2" stroke-dasharray="3 3" />
    <path d={d} fill="none" stroke="#30D158" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" clip-path="url(#sp-up-{uid})" />
    <path d={d} fill="none" stroke="#FF6961" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" clip-path="url(#sp-dn-{uid})" />
  {:else}
    <path d={d} fill="none" stroke={up ? "#30D158" : "#FF6961"} stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" />
  {/if}
</svg>{:else}<span class="spk" aria-hidden="true"><span class="sk-box" style="display:block;aspect-ratio:{w} / {h}"></span></span>{/if}

<style>.spk { width: auto; flex: none; display: block; }</style>
