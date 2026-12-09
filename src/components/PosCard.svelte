<script>
  // Kartu posisi DLMM bergaya halaman "My Positions" Meteora:
  // range harga, PnL, likuiditas, fee belum klaim, lalu grafik bin dengan penanda harga pool.
  import { mask } from "../lib/store.svelte.js";
  import { fmt, cls } from "../lib/logic.js";
  import { IC_SOL } from "../lib/icons.js";

  let { q } = $props();

  const step = $derived(q.bin || 0);
  const act = $derived(q.act ?? null);
  const bins = $derived(q.bins || []);
  const has = $derived(bins.length > 0);
  const lo = $derived(has ? Math.min(...bins.map((b) => b.lo)) : 0);
  const hi = $derived(has ? Math.max(...bins.map((b) => b.hi)) : 0);
  const nBin = $derived(hi - lo + 1);
  const out = $derived(act == null || !has ? 0 : act < lo ? -1 : act > hi ? 1 : 0);

  // Harga per bin dari harga pool aktif (fallback ke min/max dari API).
  const px = (id) => (q.px != null && act != null ? q.px * Math.pow(1 + step / 10000, id - act) : null);
  const minP = $derived(has ? (px(lo) ?? Math.min(...bins.map((b) => b.minP))) : null);
  const maxP = $derived(has ? (px(hi) ?? Math.max(...bins.map((b) => b.maxP))) : null);

  // Bin yang benar-benar terisi (gabungan semua posisi di pool ini).
  const filled = $derived.by(() => { const s = new Set(); for (const b of bins) for (let i = b.lo; i <= b.hi; i++) s.add(i); return s; });

  // Sumbu: range posisi; kalau harga di luar range, sumbu melebar sampai harga + sedikit ruang.
  const pad = $derived(out ? Math.max(2, Math.round(nBin * 0.12)) : 0);
  const a0 = $derived(Math.min(lo, act ?? lo) - (out < 0 ? pad : 0));
  const a1 = $derived(Math.max(hi, act ?? hi) + (out > 0 ? pad : 0));
  // Terlalu banyak bin: kelompokkan supaya batang tetap terbaca di layar HP (maks ~36 batang).
  const per = $derived(Math.max(1, Math.ceil((a1 - a0 + 1) / 36)));
  const cols = $derived.by(() => {
    const r = [];
    for (let s = a0; s <= a1; s += per) {
      const e = Math.min(a1, s + per - 1);
      let f = 0; for (let i = s; i <= e; i++) if (filled.has(i)) f++;
      // kind: base = token X (di atas harga), quote = SOL (di bawah harga), mix = berisi bin aktif.
      const kind = !f ? "" : act == null ? "base" : e < act ? "quote" : s > act ? "base" : "mix";
      r.push({ s, e, kind });
    }
    return r;
  });
  const ncol = $derived(cols.length);
  const actPos = $derived(act == null ? null : ((Math.floor((act - a0) / per) + 0.5) / ncol) * 100);
  const tipPos = $derived(actPos == null ? 50 : Math.min(88, Math.max(12, actPos)));

  const pctOf = (id) => (act == null ? null : (Math.pow(1 + step / 10000, id - act) - 1) * 100);
  const sg = (v) => (v == null ? "" : (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(Math.abs(v) < 10 ? 1 : 0) + "%");

  const pnlPct = $derived(q.sol - q.pnl > 0 ? (q.pnl / (q.sol - q.pnl)) * 100 : null);
  const link = $derived(q.addr ? "https://app.meteora.ag/dlmm/" + q.addr : null);

  // Harga kecil ditulis gaya Meteora: 0.000811 -> 0.0₃811.
  function pxParts(n) {
    if (n == null || !isFinite(n)) return { a: "--", z: 0, b: "" };
    if (n >= 1) return { a: fmt(n, n >= 1000 ? 2 : 4), z: 0, b: "" };
    if (n >= 0.01) return { a: n.toFixed(4), z: 0, b: "" };
    const z = Math.floor(-Math.log10(n)); // jumlah nol setelah koma
    const sig = (n * Math.pow(10, z + 1)).toFixed(3).replace(".", "").replace(/0+$/, "") || "0";
    return { a: "0.0", z, b: sig.slice(0, 4) };
  }
</script>

{#snippet price(n)}
  {@const p = pxParts(n)}
  <span class="px">{p.a}{#if p.z}<sub>{p.z}</sub>{p.b}{/if}</span>
{/snippet}

<svelte:element this={link ? "a" : "div"} class="pc" href={link} target={link ? "_blank" : null} rel={link ? "noopener" : null} aria-label={link ? q.x + "/" + q.y + ", buka di Meteora" : null}>
  <div class="hd">
    <span class="tk" aria-hidden="true"><i class="tx">{(q.x || "?").slice(0, 1)}</i><i class="ty">{(q.y || "?").slice(0, 1)}</i></span>
    <b class="pair">{q.x}/{q.y}</b>
    {#if has || q.out}<span class="st" class:off={q.out || out}><i></i>{q.out || out ? "Luar range" : "Dalam range"}</span>{/if}
    {#if link}<svg class="go" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>{/if}
  </div>

  <div class="rng num">
    {#if has && minP != null}{@render price(minP)} – {@render price(maxP)}<span class="mut">&nbsp;·&nbsp;{nBin} bin&nbsp;·&nbsp;step {step}</span>{:else}&nbsp;{/if}
  </div>

  <div class="st3">
    <div><small>Likuiditas</small><b class="num">{@html IC_SOL}{mask(fmt(q.sol, q.sol >= 100 ? 2 : 3))}</b></div>
    <div><small>PnL</small><b class="num {cls(q.pnl)}">{mask((q.pnl >= 0 ? "+" : "−") + fmt(Math.abs(q.pnl), 3))}</b>{#if pnlPct != null && isFinite(pnlPct)}<em class="num {cls(q.pnl)}">{mask((pnlPct >= 0 ? "+" : "") + fmt(pnlPct, 2) + "%")}</em>{/if}</div>
    <div><small>Fee</small><b class="num">{@html IC_SOL}{mask(fmt(q.fee, 4))}</b></div>
  </div>

  {#if has}
    <div class="ch" role="img" aria-label="Sebaran {nBin} bin, harga pool {out ? (out < 0 ? 'di bawah' : 'di atas') + ' range' : 'di dalam range'}">
      {#if act != null && q.px != null}
        <span class="tip num" class:off={out} style="left:{tipPos}%">{@render price(q.px)}</span>
      {/if}
      <div class="bars" style="--n:{ncol};--gap:{ncol > 24 ? 1 : ncol > 10 ? 2 : 3}px">
        {#each cols as c}<span class="cb {c.kind}"></span>{/each}
        {#if actPos != null}<b class="mk" class:off={out} style="left:{actPos}%"></b>{/if}
      </div>
    </div>
    <div class="ax num"><span>{sg(pctOf(lo))}</span><span class="lg"><i class="tx"></i>{q.x}<i class="ty"></i>{q.y}</span><span>{sg(pctOf(hi + 1))}</span></div>
  {:else if q.addr && !q.done}
    <div class="ph sk-box"></div>
  {/if}
</svelte:element>

<style>
  .pc { --tx: #6A4FE8; --ty: #46A9D6; display: block; background: var(--pc-surface-1); border-radius: 16px; padding: 14px 14px 12px; margin: 0 16px; color: inherit; -webkit-tap-highlight-color: transparent; transition: background .15s; }
  .pc + :global(.pc) { margin-top: 10px; }
  a.pc:active { background: var(--pc-surface-2); }

  .hd { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .tk { position: relative; width: 36px; height: 22px; flex: none; }
  .tk i { position: absolute; top: 0; width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font: 700 10.5px/1 var(--pc-font); font-style: normal; color: #fff; box-shadow: 0 0 0 2px var(--pc-surface-1); }
  .tk .tx { left: 0; z-index: 1; background: var(--tx); }
  .tk .ty { left: 14px; background: linear-gradient(135deg, #9945FF, #14F195); }
  .pair { font-size: 16px; font-weight: 650; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .st { margin-left: auto; flex: none; display: inline-flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 600; padding: 3px 8px; border-radius: 99px; background: rgba(48, 209, 88, .14); color: #7ee79a; white-space: nowrap; }
  .st i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
  .st.off { background: rgba(255, 159, 10, .16); color: #ffb340; }
  .go { flex: none; width: 16px; height: 16px; color: var(--pc-text-3); }
  .hd > .pair + .go { margin-left: auto; }

  .rng { font-size: 13px; color: var(--pc-text-2); margin: 4px 0 0 44px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .rng .mut { color: var(--pc-text-3); }
  .px sub { font-size: .7em; vertical-align: -.25em; line-height: 0; margin: 0 .5px; }

  .st3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin-top: 12px; background: var(--pc-surface-2); border-radius: 12px; padding: 9px 0; }
  .st3 > div { padding: 0 10px; min-width: 0; }
  .st3 > div + div { border-left: .5px solid var(--pc-surface-3); }
  .st3 small { display: block; font-size: 11px; color: var(--pc-text-2); }
  .st3 b { display: block; font-size: 15px; font-weight: 600; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .st3 b :global(svg.ic) { width: 12px; height: 12px; margin-right: 4px; vertical-align: -1px; }
  .st3 em { display: block; font-style: normal; font-size: 11px; font-weight: 500; margin-top: 1px; }

  .ch { position: relative; padding-top: 24px; margin-top: 10px; }
  .tip { position: absolute; top: 0; transform: translateX(-50%); font-size: 11px; font-weight: 600; padding: 2px 7px; border-radius: 6px; background: #fff; color: #000; white-space: nowrap; pointer-events: none; }
  .tip.off { background: var(--pc-warning); }
  .bars { position: relative; height: 52px; display: grid; grid-template-columns: repeat(var(--n), 1fr); grid-template-rows: 100%; gap: var(--gap); border-bottom: 1px solid var(--pc-surface-3); }
  .cb { border-radius: 3px 3px 0 0; background: rgba(255, 255, 255, .04); }
  .cb.base, .lg i.tx { background: var(--tx); }
  .cb.quote, .lg i.ty { background: var(--ty); }
  .cb.mix { background: linear-gradient(180deg, var(--ty) 0 46%, var(--tx) 46% 100%); }
  .mk { position: absolute; top: -6px; bottom: -1px; width: 2px; margin-left: -1px; background: #fff; border-radius: 1px; }
  .mk.off { background: var(--pc-warning); }

  .ax { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 11px; color: var(--pc-text-3); margin-top: 6px; }
  .lg { display: inline-flex; align-items: center; gap: 5px; color: var(--pc-text-2); min-width: 0; overflow: hidden; white-space: nowrap; }
  .lg i { display: inline-block; width: 7px; height: 7px; border-radius: 2px; }
  .lg i + i, .lg i.ty { margin-left: 6px; }
  @media (max-width: 350px) { .st3 > div { padding: 0 8px; } .st3 b { font-size: 14px; } .pair { font-size: 15px; } }
  .ph { height: 82px; margin-top: 10px; }
</style>
