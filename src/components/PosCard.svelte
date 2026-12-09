<script>
  // Kartu posisi DLMM bergaya halaman "My Positions" Meteora:
  // range harga, PnL, likuiditas, fee belum klaim, lalu grafik bin dengan penanda harga pool.
  import { mask } from "../lib/store.svelte.js";
  import { fmt, cls } from "../lib/logic.js";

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
  // Terlalu banyak bin: kelompokkan supaya batang tetap terbaca di layar HP (maks ~48 batang).
  const per = $derived(Math.max(1, Math.ceil((a1 - a0 + 1) / 48)));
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
  const tipPos = $derived(actPos == null ? 50 : Math.min(82, Math.max(18, actPos)));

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

<article class="pc">
  <header class="pc-hd">
    <div class="pc-tk" aria-hidden="true">
      <span class="tk tx">{(q.x || "?").slice(0, 1)}</span>
      <span class="tk ty">{(q.y || "?").slice(0, 1)}</span>
    </div>
    <div class="pc-ttl">
      <div class="pc-rng num">
        {#if has && minP != null}{@render price(minP)}<span class="dash">–</span>{@render price(maxP)}{:else}{q.x}/{q.y}{/if}
      </div>
      <div class="pc-sub">
        <span>{q.x}/{q.y}<span class="sep">·</span>bin step {step}</span>
        {#if has || q.out}
          <span class="st" class:off={q.out || out}><i></i>{q.out || out ? "Di luar range" : "Dalam range"}</span>
        {/if}
      </div>
    </div>
  </header>

  <div class="pc-kv">
    <div>
      <div class="l">PnL</div>
      <div class="v num {cls(q.pnl)}">{mask((q.pnl >= 0 ? "+" : "-") + fmt(Math.abs(q.pnl), 4) + " SOL")}{#if pnlPct != null && isFinite(pnlPct)}<small>&nbsp;({mask((pnlPct >= 0 ? "+" : "") + fmt(pnlPct, 2) + "%")})</small>{/if}</div>
    </div>
    <div>
      <div class="l">Harga pool</div>
      <div class="v num">{#if q.px != null}{@render price(q.px)}{:else}--{/if}</div>
    </div>
  </div>

  <div class="pc-kv">
    <div>
      <div class="l">Likuiditas</div>
      <div class="v num">{mask(fmt(q.sol, 4))} <span class="u">SOL</span></div>
    </div>
    <div>
      <div class="l">Fee belum klaim</div>
      <div class="v num">{mask(fmt(q.fee, 4))} <span class="u">SOL</span></div>
    </div>
  </div>

  {#if has}
    <div class="pc-lg"><span><i class="tx"></i>{q.x}</span><span><i class="ty"></i>{q.y}</span></div>
    <div class="pc-ch" role="img" aria-label="Sebaran {nBin} bin, harga pool {out ? (out < 0 ? 'di bawah' : 'di atas') + ' range' : 'di dalam range'}">
      {#if act != null}
        <div class="tip" class:off={out} style="left:{tipPos}%">
          <small>Harga pool</small>
          <b class="num">{#if q.px != null}{@render price(q.px)}{:else}bin {act}{/if}</b>
        </div>
      {/if}
      <div class="bars" style="--n:{ncol};--gap:{ncol > 30 ? 1 : ncol > 14 ? 2 : 4}px">
        {#each cols as c}
          <span class="bar {c.kind}"></span>
        {/each}
        {#if actPos != null}<b class="mk" class:off={out} style="left:{actPos}%"></b>{/if}
      </div>
      <div class="axis"></div>
    </div>
    <div class="pc-ax num">
      <span>{@render price(minP)}<em>{sg(pctOf(lo))}</em></span>
      <span class="mid">{nBin} bin</span>
      <span class="r">{@render price(maxP)}<em>{sg(pctOf(hi + 1))}</em></span>
    </div>
  {:else if q.addr && !q.done}
    <div class="pc-ph sk-box"></div>
  {/if}

  {#if link}
    <a class="pc-go" href={link} target="_blank" rel="noopener">
      Buka di Meteora
      <svg class="go" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>
    </a>
  {/if}
</article>

<style>
  .pc { --tx: #5B3FD6; --ty: #46A9D6; background: var(--pc-surface-1); border-radius: 18px; padding: 16px; margin: 0 16px; }
  .pc + :global(.pc) { margin-top: 12px; }

  .pc-hd { display: flex; align-items: center; gap: 12px; padding-bottom: 14px; border-bottom: .5px solid var(--pc-separator); }
  .pc-tk { position: relative; width: 50px; height: 32px; flex: none; }
  .tk { position: absolute; top: 0; width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; font-size: 13px; font-weight: 700; color: #fff; border: 2px solid var(--pc-surface-1); }
  .tk.tx { left: 0; background: var(--tx); }
  .tk.ty { left: 18px; background: linear-gradient(135deg, #9945FF, #14F195); }
  .pc-ttl { min-width: 0; flex: 1; }
  .pc-rng { font-size: 21px; font-weight: 700; letter-spacing: -.3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .dash { color: var(--pc-text-2); margin: 0 6px; font-weight: 500; }
  .pc-sub { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 10px; font-size: 13px; color: var(--pc-text-2); margin-top: 4px; }
  .sep { margin: 0 6px; }
  .st { flex: none; display: inline-flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 600; padding: 3px 8px; border-radius: 99px; background: rgba(48, 209, 88, .14); color: #7ee79a; }
  .st i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
  .st.off { background: rgba(255, 159, 10, .16); color: #ffb340; }

  .pc-kv { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 14px 0; border-bottom: .5px solid var(--pc-separator); }
  .pc-kv .l { font-size: 13px; color: var(--pc-text-2); }
  .pc-kv .v { font-size: 17px; font-weight: 600; margin-top: 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pc-kv .v small { font-size: 13px; font-weight: 500; }
  .u { color: var(--pc-text-2); font-weight: 500; font-size: 14px; }
  .px sub { font-size: .68em; vertical-align: -.25em; line-height: 0; margin: 0 .5px; }

  .pc-lg { display: flex; gap: 16px; font-size: 13px; color: var(--pc-text-2); margin: 16px 0 0; }
  .pc-lg i { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 6px; vertical-align: 0; }
  .pc-lg i.tx, .bar.base { background: var(--tx); }
  .pc-lg i.ty, .bar.quote { background: var(--ty); }

  .pc-ch { position: relative; padding-top: 52px; margin-top: 4px; }
  .tip { position: absolute; top: 0; transform: translateX(-50%); background: var(--pc-surface-2); border: .5px solid var(--pc-surface-3); border-radius: 9px; padding: 5px 10px; text-align: center; white-space: nowrap; pointer-events: none; }
  .tip small { display: block; font-size: 11px; color: var(--pc-text-2); }
  .tip b { font-size: 13px; font-weight: 600; }
  .tip.off { border-color: rgba(255, 159, 10, .5); }
  .bars { position: relative; height: 96px; display: grid; grid-template-columns: repeat(var(--n), 1fr); gap: var(--gap); align-items: end; }
  .bar { height: 100%; border-radius: 5px 5px 0 0; background: rgba(255, 255, 255, .035); }
  .bar.mix { background: linear-gradient(180deg, var(--ty) 0 46%, var(--tx) 46% 100%); }
  .mk { position: absolute; top: -8px; bottom: 0; width: 2px; margin-left: -1px; background: #fff; border-radius: 1px; box-shadow: 0 0 6px rgba(255, 255, 255, .6); }
  .mk.off { background: var(--pc-warning); box-shadow: 0 0 6px rgba(255, 159, 10, .7); }
  .axis { height: 1px; background: var(--pc-surface-3); }

  .pc-ax { display: grid; grid-template-columns: 1fr auto 1fr; gap: 8px; font-size: 12.5px; color: var(--pc-text-2); margin-top: 8px; }
  .pc-ax em { display: block; font-style: normal; font-size: 11px; color: var(--pc-text-3); margin-top: 1px; }
  .pc-ax .mid { text-align: center; align-self: center; }
  .pc-ax .r { text-align: right; }
  .pc-ph { height: 150px; margin-top: 16px; }

  .pc-go svg.go { width: 16px; height: 16px; flex: none; }
  .pc-go { display: flex; white-space: nowrap; align-items: center; justify-content: center; gap: 6px; margin-top: 16px; height: 44px; border-radius: 12px; background: var(--pc-surface-2); color: var(--pc-text); font-size: 15px; font-weight: 600; }
  .pc-go:active { background: var(--pc-surface-3); }
</style>
