<script>
  // Kartu ringkas riwayat posisi di Beranda. Periode sama dengan drawer (closedSpan: n hari terakhir atau tanggal custom).
  // Batang: per hari sampai 1 bulan, per minggu untuk 2–3 bulan. Ketuk = buka drawer riwayat.
  import { st, mask, csgn, closedDays, closedRangeName, closedPending, closedSpan } from "../lib/store.svelte.js";
  import { fmt, cls, tgl, wibToday } from "../lib/logic.js";

  const ready = $derived(!closedPending());
  const sp = $derived(closedSpan());
  const n = $derived(sp.n);
  const weekly = $derived(n > 31);
  const add = (s, k) => new Date(Date.parse(s) + k * 864e5).toISOString().slice(0, 10);
  // Batang lama ke baru; hari/minggu tanpa posisi tetap ada.
  const bars = $derived.by(() => {
    const t = sp.b, by = new Map(closedDays().map((g) => [g.d, g]));
    const size = weekly ? 7 : 1, cnt = Math.ceil(n / size);
    return Array.from({ length: cnt }, (_, i) => {
      const end = add(t, -(cnt - 1 - i) * size), b = { d: end, sol: 0, usd: 0, n: 0 };
      for (let k = 0; k < size; k++) { const g = by.get(add(end, -k)); if (g) { b.sol += g.sol; b.usd += g.usd; b.n += g.rows.length; } }
      return b;
    });
  });
  const tot = $derived(bars.reduce((t, x) => ({ sol: t.sol + x.sol, usd: t.usd + x.usd, n: t.n + x.n }), { sol: 0, usd: 0, n: 0 }));
  const vmax = $derived(Math.max(1e-9, ...bars.map((x) => Math.abs(x.sol))));
  const sol = (v) => (v >= 0 ? "+" : "−") + fmt(Math.abs(v), 3);
  const sd = (d) => tgl(d, { day: "numeric", month: "short" });
</script>

<h2>Riwayat posisi</h2>
<a class="ps" href="#beranda-posisi" aria-busy={!ready} aria-label="Buka riwayat posisi">
  <div class="tp">
    <div class="lf">
      <small>{closedRangeName()}{sp.custom ? "" : " terakhir"}{#if ready && tot.n}<span>&nbsp;· {tot.n} posisi</span>{/if}</small>
      {#if ready}
        <b class="num {tot.n ? cls(tot.sol) : ''}">{tot.n ? mask(sol(tot.sol)) : "0"}<span>&nbsp;SOL</span></b>
      {:else}
        <b class="num"><span class="sk" style="min-width:120px">+0.000 SOL</span></b>
      {/if}
    </div>
    <div class="rt">
      {#if ready && tot.n}<span class="num {cls(tot.usd)}">{mask(csgn(tot.usd))}</span>{/if}
      <span class="chev" aria-hidden="true">›</span>
    </div>
  </div>
  <div class="bars" class:thin={bars.length > 7} style:--n={bars.length} aria-hidden="true">
    {#each bars as x (x.d)}
      <div class="bt">
        {#if ready && x.n}
          <i class={x.sol >= 0 ? "up" : "dn"} style:height={Math.max(8, (Math.abs(x.sol) / vmax) * 100) + "%"}></i>
        {:else}
          <i class="nil"></i>
        {/if}
      </div>
    {/each}
  </div>
  {#if bars.length <= 7}
    <div class="lbl" style:--n={bars.length} aria-hidden="true">
      {#each bars as x (x.d)}<small class:today={x.d === wibToday()}>{+x.d.slice(8)}</small>{/each}
    </div>
  {:else}
    <div class="lbl2" aria-hidden="true"><small>{sd(sp.a)}</small><small>{weekly ? "per minggu" : "per hari"}</small><small class:today={sp.b === wibToday()}>{sp.b === wibToday() ? "Hari ini" : sd(sp.b)}</small></div>
  {/if}
</a>

<style>
  .ps { display: block; margin: 0 16px; padding: 14px 16px 12px; background: var(--pc-surface-1); border-radius: 16px; color: inherit; text-decoration: none; -webkit-tap-highlight-color: transparent; transition: background .15s; }
  .ps:active { background: var(--pc-surface-2); }
  .tp { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
  .lf small { display: block; font-size: 12px; color: var(--pc-text-2); }
  .lf small span { color: var(--pc-text-3); }
  .lf b { display: block; font-size: 24px; font-weight: 650; margin-top: 2px; letter-spacing: -.3px; }
  .lf b span:not(.sk) { font-size: 14px; font-weight: 500; color: var(--pc-text-2); }
  .rt { display: flex; align-items: center; gap: 2px; font-size: 14px; font-weight: 500; white-space: nowrap; }
  .rt .chev { margin-left: 6px; }

  .bars, .lbl { display: grid; grid-template-columns: repeat(var(--n), 1fr); gap: 8px; }
  .bars { margin-top: 12px; height: 34px; align-items: end; }
  .bars.thin { gap: 3px; }
  .bt { height: 100%; display: flex; align-items: flex-end; justify-content: center; }
  .bt i { width: 100%; max-width: 26px; border-radius: 5px; display: block; }
  .thin .bt i { border-radius: 2px; }
  .bt i.up { background: var(--pc-success); }
  .bt i.dn { background: var(--pc-destructive); }
  .bt i.nil { height: 3px; background: var(--pc-surface-3); }
  .lbl { margin-top: 5px; text-align: center; }
  .lbl2 { display: flex; justify-content: space-between; margin-top: 6px; }
  .lbl small, .lbl2 small { font-size: 11px; color: var(--pc-text-3); }
  .lbl small.today, .lbl2 small.today { color: var(--pc-text); font-weight: 600; }
</style>
