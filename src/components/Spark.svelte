<script>
  // Garis mini dari deret angka (tanpa sumbu).
  let { v = [], w = 72, h = 26, tone = null } = $props();
  const d = $derived.by(() => {
    if (v.length < 2) return null;
    const mn = Math.min(...v), mx = Math.max(...v), rg = mx - mn || 1;
    return v.map((y, i) => (i ? "L" : "M") + ((i / (v.length - 1)) * w).toFixed(1) + " " + (2 + (1 - (y - mn) / rg) * (h - 4)).toFixed(1)).join(" ");
  });
  const up = $derived(tone != null ? tone : v.length > 1 && v[v.length - 1] >= v[0]);
</script>

{#if d}<svg class="spk" width={w} height={h} viewBox="0 0 {w} {h}" aria-hidden="true"><path d={d} fill="none" stroke={up ? "#30D158" : "#FF6961"} stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" /></svg>{:else}<span class="spk" aria-hidden="true"><span class="sk-box" style="display:block;aspect-ratio:{w} / {h}"></span></span>{/if}

<style>.spk { width: auto; flex: none; display: block; }</style>
