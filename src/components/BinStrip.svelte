<script>
  // Visual sebaran bin satu pool: tiap kolom = 1 bin, garis putih = active bin (harga sekarang).
  // Kiri active = bin di bawah harga (berisi token quote), kanan active = bin di atas harga (token base).
  let { bins, act, binStep } = $props();

  const lo = $derived(Math.min(...bins.map((b) => b.lo)));
  const hi = $derived(Math.max(...bins.map((b) => b.hi)));
  const outside = $derived(act == null ? 0 : act < lo ? -1 : act > hi ? 1 : 0);
  // Sumbu: range posisi plus sedikit ruang; kalau active di luar range, sumbu melebar sampai active.
  const a0 = $derived(Math.min(lo, act ?? lo) - Math.max(2, Math.round((hi - lo) * 0.06)));
  const a1 = $derived(Math.max(hi, act ?? hi) + Math.max(2, Math.round((hi - lo) * 0.06)));
  const span = $derived(a1 - a0 + 1);
  const pos = (id) => ((id - a0) / span) * 100;
  const w = (n) => (n / span) * 100;
  const n = $derived(hi - lo + 1);
  const pct = (id) => (act == null ? null : (Math.pow(1 + (binStep || 0) / 10000, id - act) - 1) * 100);
  const sg = (v) => (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(Math.abs(v) < 10 ? 1 : 0) + "%";
</script>

<div class="bs">
  <div class="bs-track">
    {#each bins as b}
      {@const split = act == null ? b.hi + 1 : Math.min(Math.max(act, b.lo), b.hi + 1)}
      {#if split > b.lo}<i class="lo" style="left:{pos(b.lo)}%;width:{w(Math.min(split, b.hi + 1) - b.lo)}%"></i>{/if}
      {#if b.hi + 1 > split}<i class="hi" style="left:{pos(Math.max(split, b.lo))}%;width:{w(b.hi + 1 - Math.max(split, b.lo))}%"></i>{/if}
    {/each}
    {#if n <= 120}
      <u class="grid" style="left:{pos(lo)}%;width:{w(n)}%;background-size:{(100 / n)}% 100%"></u>
    {/if}
    {#if act != null}
      <b class="act" class:far={outside !== 0} style="left:{pos(act)}%;width:max(2px,{w(1)}%)"></b>
    {/if}
  </div>
  <div class="bs-lbl num">
    <span>{binStep && act != null ? sg(pct(lo)) : lo}</span>
    <span class="mid">{n} bin{#if outside}<em class="out">&nbsp;· harga {outside < 0 ? "di bawah" : "di atas"} range</em>{/if}</span>
    <span>{binStep && act != null ? sg(pct(hi + 1)) : hi}</span>
  </div>
</div>

<style>
  .bs { margin-top: 10px; }
  .bs-track { position: relative; height: 34px; border-radius: 8px; background: var(--pc-surface-2); overflow: hidden; }
  i, u, b { position: absolute; top: 0; bottom: 0; display: block; }
  i.lo { background: linear-gradient(180deg, #5EB0FF, #2F7FD6); }
  i.hi { background: linear-gradient(180deg, #5DE08A, #25A957); }
  u.grid { background-image: linear-gradient(90deg, rgba(0, 0, 0, .55) 1px, transparent 1px); pointer-events: none; }
  b.act { background: #fff; box-shadow: 0 0 0 1px rgba(0, 0, 0, .6), 0 0 8px rgba(255, 255, 255, .7); }
  b.act.far { background: var(--pc-warning); box-shadow: 0 0 0 1px rgba(0, 0, 0, .6), 0 0 8px rgba(255, 159, 10, .8); }
  .bs-lbl { display: flex; justify-content: space-between; font-size: 11.5px; color: var(--pc-text-2); margin-top: 6px; gap: 8px; }
  .mid { text-align: center; }
  .out { color: var(--pc-warning); font-style: normal; }
</style>
