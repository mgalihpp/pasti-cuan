<script>
  // Kartu ringkas riwayat posisi di Beranda: PnL 7 hari + batang PnL harian. Ketuk = buka drawer riwayat.
  import { st, mask, csgn, closedDays } from "../lib/store.svelte.js";
  import { fmt, cls, wibToday } from "../lib/logic.js";

  const ready = $derived(st.cl.list != null);
  // 7 hari terakhir (lama ke baru), hari tanpa posisi tetap ada.
  const week = $derived.by(() => {
    const by = new Map(closedDays().map((g) => [g.d, g]));
    const t = Date.parse(wibToday());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(t - (6 - i) * 864e5).toISOString().slice(0, 10);
      const g = by.get(d);
      return { d, sol: g?.sol ?? 0, usd: g?.usd ?? 0, n: g?.rows.length ?? 0, w: +d.slice(8) };
    });
  });
  const tot = $derived(week.reduce((t, x) => ({ sol: t.sol + x.sol, usd: t.usd + x.usd, n: t.n + x.n }), { sol: 0, usd: 0, n: 0 }));
  const vmax = $derived(Math.max(1e-9, ...week.map((x) => Math.abs(x.sol))));
  const sol = (n) => (n >= 0 ? "+" : "−") + fmt(Math.abs(n), 3);
</script>

<h2>Riwayat posisi</h2>
<a class="ps" href="#beranda-posisi" aria-busy={!ready} aria-label="Buka riwayat posisi">
  <div class="tp">
    <div class="lf">
      <small>7 hari{#if ready && tot.n}<span>&nbsp;· {tot.n} posisi</span>{/if}</small>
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
  <div class="bars" aria-hidden="true">
    {#each week as x (x.d)}
      <div class="bc" class:today={x.d === wibToday()}>
        <div class="bt">
          {#if ready && x.n}
            <i class={x.sol >= 0 ? "up" : "dn"} style:height={Math.max(8, (Math.abs(x.sol) / vmax) * 100) + "%"}></i>
          {:else}
            <i class="nil"></i>
          {/if}
        </div>
        <small>{x.w}</small>
      </div>
    {/each}
  </div>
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

  .bars { display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; margin-top: 12px; }
  .bc { display: flex; flex-direction: column; align-items: center; gap: 5px; }
  .bt { width: 100%; height: 34px; display: flex; align-items: flex-end; justify-content: center; }
  .bt i { width: 100%; max-width: 26px; border-radius: 5px; display: block; }
  .bt i.up { background: var(--pc-success); }
  .bt i.dn { background: var(--pc-destructive); }
  .bt i.nil { height: 3px; background: var(--pc-surface-3); }
  .bc small { font-size: 11px; color: var(--pc-text-3); }
  .bc.today small { color: var(--pc-text); font-weight: 600; }
</style>
