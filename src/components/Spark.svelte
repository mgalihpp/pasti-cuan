<script>
  // Garis mini dari deret angka (tanpa sumbu).
  // base: nilai batas warna, garis hijau saat nilainya >= base dan merah saat di bawahnya. Tanpa base, satu warna dari tone.
  let { v = [], w = 72, h = 26, tone = null, base = null, labels = [], format = null, label = "Grafik" } = $props();
  // Garis dipecah per warna di titik nyebrang base. Dipecah menurut nilai, bukan clip tinggi piksel, karena
  // selisih kecil dari base bisa lebih tipis dari tebal garis dan warnanya jadi campur.
  const parts = $derived.by(() => {
    if (v.length < 2) return [];
    const mn = Math.min(...v), mx = Math.max(...v), rg = mx - mn || 1;
    const pt = (i, y) => ((i / (v.length - 1)) * w).toFixed(1) + " " + (2 + (1 - (y - mn) / rg) * (h - 4)).toFixed(1);
    const isUp = (y) => (base != null ? y >= base : tone ?? v[v.length - 1] >= v[0]);
    let cur = { up: isUp(v[0]), d: "M" + pt(0, v[0]) };
    const out = [cur];
    for (let i = 1; i < v.length; i++) {
      const a = v[i - 1], b = v[i];
      if (isUp(b) !== cur.up) {
        const cross = pt(i - 1 + (a - base) / (a - b), base);
        cur.d += " L" + cross;
        out.push((cur = { up: isUp(b), d: "M" + cross }));
      }
      cur.d += " L" + pt(i, b);
    }
    return out;
  });
  let selected = $state(null);
  let touching = false;
  let hideTimer;
  const selectedText = $derived(selected == null ? "" : (format ? format(v[selected]) : String(v[selected])));
  function selectAt(event) {
    if (v.length < 2) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    selected = Math.max(0, Math.min(v.length - 1, Math.round((event.clientX - bounds.left) / bounds.width * (v.length - 1))));
  }
  function down(event) {
    clearTimeout(hideTimer);
    touching = event.pointerType !== "mouse";
    if (touching) event.currentTarget.setPointerCapture(event.pointerId);
    selectAt(event);
  }
  function move(event) {
    if (event.pointerType === "mouse" || touching) selectAt(event);
  }
  function end(event) {
    if (event.pointerType !== "mouse") {
      touching = false;
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => (selected = null), 2400);
    }
  }
  function key(event) {
    if (event.key === "Escape") { selected = null; return; }
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    selected = Math.max(0, Math.min(v.length - 1, (selected ?? v.length - 1) + (event.key === "ArrowLeft" ? -1 : 1)));
  }
</script>

{#snippet line()}
<svg class="spk" width={w} height={h} viewBox="0 0 {w} {h}" preserveAspectRatio="none" aria-hidden="true">
  {#each parts as p}<path d={p.d} fill="none" stroke={p.up ? "#30D158" : "#FF6961"} stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" />{/each}
</svg>
{/snippet}

{#if parts.length && format}
  <div class="inspect" role="slider" tabindex="0" aria-label={label} aria-valuemin="0" aria-valuemax={v.length - 1} aria-valuenow={selected ?? v.length - 1} aria-valuetext={selectedText || format(v[v.length - 1])}
    onpointerdown={down} onpointermove={move} onpointerup={end} onpointercancel={end}
    onpointerleave={(event) => { if (event.pointerType === "mouse") selected = null; }} onkeydown={key} onblur={() => (selected = null)}>
    {@render line()}
    {#if selected != null && selected < v.length}
      <span class="cursor" style:left="{selected / (v.length - 1) * 100}%" aria-hidden="true"></span>
      <span class="tip" class:left={selected < v.length / 3} class:right={selected > v.length * 2 / 3} aria-hidden="true"><b>{selectedText}</b>{#if labels[selected]}<small>{labels[selected]}</small>{/if}</span>
    {/if}
  </div>
{:else if parts.length}{@render line()}{:else}<span class="spk" aria-hidden="true"><span class="sk-box" style="display:block;aspect-ratio:{w} / {h}"></span></span>{/if}

<style>
  .spk { width: auto; flex: none; display: block; }
  .inspect { position: relative; width: 100%; margin-top: auto; padding-top: 6px; touch-action: pan-y; cursor: crosshair; min-width: 0; }
  .inspect .spk { width: 100%; height: auto; overflow: visible; }
  .cursor { position: absolute; top: 6px; bottom: 0; width: 1px; background: var(--pc-text-2); opacity: .65; pointer-events: none; }
  .tip { position: absolute; z-index: 3; bottom: 100%; left: 50%; transform: translateX(-50%); display: grid; gap: 2px; padding: 5px 8px; border-radius: 8px; background: var(--pc-surface-3); color: var(--pc-text); box-shadow: 0 2px 8px #0006; white-space: nowrap; pointer-events: none; font-size: 12px; font-variant-numeric: tabular-nums; }
  .tip.left { left: 0; transform: none; }
  .tip.right { left: auto; right: 0; transform: none; }
  /* Ukuran ditulis lengkap supaya tidak ikut gaya angka besar dari kotak induk (.rk-t b, .rk-t small). */
  .tip b { height: auto; margin: 0; font-size: 12px; line-height: normal; font-weight: 700; }
  .tip small { color: var(--pc-text-2); font-size: 10px; line-height: normal; }
  .inspect:focus-visible { outline: 2px solid var(--pc-primary); border-radius: 4px; }
</style>
