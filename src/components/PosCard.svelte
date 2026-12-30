<script>
  // Kartu posisi DLMM bergaya halaman "My Positions" Meteora:
  // range harga, PnL, likuiditas, fee belum klaim, lalu grafik bin dengan penanda harga pool.
  import { mask, st } from "../lib/store.svelte.js";
  import { fmt, cls, pxParts } from "../lib/logic.js";
  import { IC_SOL } from "../lib/icons.js";
  import { marquee } from "../lib/marquee.js";
  import { positionBins } from "../lib/positionBins.js";

  let { q, nolink = false } = $props();

  const step = $derived(q.pro ? 1 : q.bin || 0);
  const unit = $derived(q.pro ? "tick" : "bin");
  const gap = $derived(q.pro ? q.spacing : q.bin);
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

  const distribution = $derived(positionBins(q));
  const cols = $derived(distribution?.cols || []);
  const a0 = $derived(distribution?.a0 ?? lo);
  const ncol = $derived(cols.length);
  // Tinggi batang: proporsional isi (nilai SOL) kalau ada data per bin; kalau tidak, rata.
  const hOf = (c) => distribution?.height(c) ?? 100;
  const actPos = $derived(distribution?.active ?? null);
  const tipPos = $derived(actPos == null ? 50 : Math.min(88, Math.max(12, actPos)));

  // Hover/sentuh batang: tooltip pindah ke bin itu (harga, selisih dari bin aktif, isi). Lepas = balik ke bin aktif.
  let hv = $state(null), barsEl = $state(null), hvT = null;
  function pick(ev) {
    if (!barsEl || !ncol) return;
    clearTimeout(hvT);
    const rc = barsEl.getBoundingClientRect();
    hv = Math.max(0, Math.min(ncol - 1, Math.floor(((ev.clientX - rc.left) / rc.width) * ncol)));
  }
  const unpick = () => { hv = null; };
  const onLeave = (ev) => { if (ev.pointerType === "mouse") unpick(); };
  const onUp = (ev) => { if (ev.pointerType !== "mouse") { clearTimeout(hvT); hvT = setTimeout(unpick, 1800); } };
  const hc = $derived(hv != null ? cols[hv] ?? null : null);
  const hPos = $derived(hc ? Math.min(88, Math.max(12, ((hv + 0.5) / ncol) * 100)) : tipPos);
  const hPx = $derived(hc ? px(hc.s) : q.px);
  const hAct = $derived(hc && act != null && act >= hc.s && act <= hc.e);

  const pctOf = (id) => (act == null ? null : (Math.pow(1 + step / 10000, id - act) - 1) * 100);
  const sg = (v) => (v == null ? "" : (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(Math.abs(v) < 10 ? 1 : 0) + "%");

  const pnlPct = $derived(q.sol - q.pnl > 0 ? (q.pnl / (q.sol - q.pnl)) * 100 : null);
  // Komposisi token (dari endpoint posisi). Persentase dihitung dari nilai SOL masing-masing token.
  const tok = $derived(q.tok);
  const xShare = $derived(tok && tok.xs + tok.ys > 0 ? (tok.xs / (tok.xs + tok.ys)) * 100 : null);
  // Jumlah token ringkas: 13330 -> 13.33K, 0.05264 -> 0.05264.
  function amt(n) {
    const a = Math.abs(n || 0);
    if (a >= 1e9) return fmt(n / 1e9, 2) + "B";
    if (a >= 1e6) return fmt(n / 1e6, 2) + "M";
    if (a >= 1e4) return fmt(n / 1e3, 2) + "K";
    if (a >= 100) return fmt(n, 1);
    if (a >= 10) return fmt(n, 2);
    if (a >= 1) return fmt(n, 4);
    if (a === 0) return "0";
    return Number(n).toPrecision(4).replace(/0+$/, "");
  }
  let bad = $state({});
  // sk: kartu bayangan saat daftar posisi belum termuat. pend: data bin/token pool ini belum datang.
  // Keduanya merender struktur yang sama dengan kartu jadi, supaya tinggi kartu tidak berubah saat data masuk.
  const sk = $derived(!!q.sk);
  const pend = $derived(sk || (!!q.addr && !q.done && !has));
  // Ketuk kartu = buka halaman grafik pool posisi ini.
  const link = $derived(q.addr && !sk && !nolink ? "#grafik-" + q.addr : null);

</script>

{#snippet ico(k, c)}
  {@const src = q["i" + k] || st.ic[q["m" + k]]}
  {@const sym = q[k] || "?"}
  <i class={c}>{#if src && !bad[k]}<img {src} alt="" loading="lazy" onerror={() => (bad = { ...bad, [k]: true })} />{:else}{sym.slice(0, 1)}{/if}</i>
{/snippet}

{#snippet price(n)}
  {@const p = pxParts(n)}
  <span class="px">{p.a}{#if p.z}<sub>{p.z}</sub>{p.b}{/if}</span>
{/snippet}

<svelte:element this={link ? "a" : "div"} class="pc" href={link} aria-label={link ? q.x + "/" + q.y + ", buka grafik" : null} aria-busy={pend || null}>
  <div class="hd" data-mo="rows">
    {#if sk}
      <span class="tk sk-box" aria-hidden="true"></span>
      <b class="pair"><span class="sk">TOKEN/SOL</span></b>
    {:else}
      <span class="tk" aria-hidden="true">{@render ico("x", "tx")}{@render ico("y", "ty")}</span>
      <b class="pair" use:marquee>{q.x}/{q.y}</b>
      {#if q.pro}<span class="pro">DLMM Pro</span>{/if}
    {/if}
    {#if has || q.out}<span class="st" class:off={q.out || out}><i></i>{q.out || out ? "Luar range" : "Dalam range"}</span>{:else if pend}<span class="st sk">Dalam range</span>{/if}
    {#if link}<svg class="go" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>{/if}
  </div>

  <div class="rng num" use:marquee>
    {#if has && minP != null}{@render price(minP)} – {@render price(maxP)}<span class="mut">&nbsp;·&nbsp;{nBin} {unit}{#if gap}&nbsp;·&nbsp;{q.pro ? "spacing" : "step"} {gap}{/if}</span>{:else if pend}<span class="sk">0.0000 – 0.0000 · 00 bin · step 00</span>{:else}&nbsp;{/if}
  </div>

  <div class="st3" data-mo>
    {#if sk}
      <div><small>Likuiditas</small><b class="num"><span class="sk">0.000 SOL</span></b></div>
      <div><small>PnL</small><b class="num"><span class="sk">+0.000</span></b><em class="num"><span class="sk">+0.00%</span></em></div>
      <div><small>Fee</small><b class="num"><span class="sk">0.0000</span></b></div>
    {:else}
      <div><small>Likuiditas</small><b class="num" use:marquee>{@html IC_SOL}{mask(fmt(q.sol, q.sol >= 100 ? 2 : 3))}</b></div>
      <div><small>PnL</small><b class="num {cls(q.pnl)}" use:marquee>{mask((q.pnl >= 0 ? "+" : "−") + fmt(Math.abs(q.pnl), 3))}</b>{#if pnlPct != null && isFinite(pnlPct)}<em class="num {cls(q.pnl)}">{mask((pnlPct >= 0 ? "+" : "") + fmt(pnlPct, 2) + "%")}</em>{/if}</div>
      <div><small>Fee</small><b class="num" use:marquee>{@html IC_SOL}{mask(fmt(q.fee, 4))}</b></div>
    {/if}
  </div>

  {#if pend}
    <!-- Bayangan komposisi token + grafik bin: markup dan kelas sama dengan versi jadi di bawah. -->
    <div class="tks" aria-hidden="true">
      <div class="tb sk-box"></div>
      <div class="tr th"><span>Token</span><span>Jumlah</span><span>Fee</span></div>
      {#each [true, false] as two}
        <div class="tr">
          <span class="tn"><i class="sk-box"></i><span class="tl"><b><span class="sk">TOKEN</span></b><small><span class="sk">00%</span></small></span></span>
          <span class="num"><b><span class="sk">0.0000</span></b>{#if two}<small><span class="sk">≈ 0.000 SOL</span></small>{/if}</span>
          <span class="num"><span class="sk">0.0000</span></span>
        </div>
      {/each}
    </div>
    <div class="ch" aria-hidden="true"><div class="bars sk-box"></div></div>
    <div class="ax num" aria-hidden="true"><span class="sk">−00%</span><span class="lg sk">TOKEN SOL</span><span class="sk">+00%</span></div>
  {:else if tok}
    <div class="tks" data-mo="rows">
      {#if xShare != null}
        <div class="tb" role="img" aria-label="{q.x} {fmt(xShare, 0)}%, {q.y} {fmt(100 - xShare, 0)}%"><i class="tx mo-gx" style="width:{xShare}%"></i><i class="ty mo-gx"></i></div>
      {/if}
      <div class="tr th"><span>Token</span><span>Jumlah</span><span>Fee</span></div>
      {#each [["x", "tx", tok.x, tok.xs, tok.fx, xShare], ["y", "ty", tok.y, tok.ys, tok.fy, xShare == null ? null : 100 - xShare]] as [k, c, a, as, f, sh]}
        <div class="tr">
          <span class="tn">{@render ico(k, c)}<span class="tl"><b use:marquee>{q[k]}</b>{#if sh != null}<small use:marquee>{fmt(sh, 0)}%</small>{/if}</span></span>
          <span class="num"><b use:marquee>{mask(amt(a))}</b>{#if q[k] !== "SOL" && q[k] !== "WSOL" && as > 0}<small use:marquee>≈ {mask(fmt(as, 3))} SOL</small>{/if}</span>
          <span class="num" use:marquee>{mask(amt(f))}</span>
        </div>
      {/each}
    </div>
  {/if}

  {#if has}
    <div class="ch" role="img" aria-label="Sebaran {nBin} {unit}, harga pool {out ? (out < 0 ? 'di bawah' : 'di atas') + ' range' : 'di dalam range'}">
      {#if act != null && hPx != null}
        <span class="tipx mo-glide" style:transform="translateX({hPos}%)"><span class="tip num" class:off={out && !hc}>{@render price(hPx)}{#if hc}<small>{hAct ? "aktif" : sg(pctOf(hc.s))}{#if hc.v > 0} · {fmt(hc.v, 3)} SOL{/if}</small>{/if}</span></span>
      {/if}
      <div class="bars" bind:this={barsEl} style="--n:{ncol};--gap:{ncol > 24 ? 1 : ncol > 10 ? 2 : 3}px" style:touch-action="pan-y" onpointerdown={pick} onpointermove={pick} onpointerleave={onLeave} onpointerup={onUp} onpointercancel={onUp}>
        {#each cols as c, i}<span class="cb mo-gy {c.kind}" style:--b={i / ncol} class:dim={hv != null && hv !== i} style:--ys={c.kind === "mix" ? c.ys + "%" : null} style:height={hOf(c) + "%"}></span>{/each}
        {#if actPos != null}<b class="mk" class:off={out} style="left:{actPos}%"></b>{/if}
      </div>
    </div>
    <div class="ax num"><span>{sg(pctOf(lo))}</span><span class="lg"><i class="tx"></i>{q.x}<i class="ty"></i>{q.y}</span><span>{sg(pctOf(hi + 1))}</span></div>
  {/if}
</svelte:element>

<style>
  .pc { --tx: #6A4FE8; --ty: #46A9D6; display: block; background: var(--pc-surface-1); border-radius: 16px; padding: 14px 14px 12px; margin: 0 16px; color: inherit; -webkit-tap-highlight-color: transparent; transition: background .15s, scale .18s var(--mo-out); }
  .pc + :global(.pc) { margin-top: 10px; }
  a.pc:active { background: var(--pc-surface-2); }

  .hd { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .tk { position: relative; width: 36px; height: 22px; flex: none; }
  .tk i { overflow: hidden; position: absolute; top: 0; width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font: 700 10.5px/1 var(--pc-font); font-style: normal; color: #fff; box-shadow: 0 0 0 2px var(--pc-surface-1); }
  .tk .tx { left: 0; z-index: 1; background: var(--tx); }
  .tk .ty { left: 14px; background: linear-gradient(135deg, #9945FF, #14F195); }
  .pair { font-size: 16px; font-weight: 650; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pro { flex: none; font-size: 10px; font-weight: 650; letter-spacing: .02em; padding: 2px 6px; border-radius: 99px; }
  .st { margin-left: auto; flex: none; display: inline-flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 600; padding: 3px 8px; border-radius: 99px; background: rgba(48, 209, 88, .14); color: #7ee79a; white-space: nowrap; }
  .st i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
  .st:not(.off) i { animation: p 2s infinite; }
  .st.off { background: rgba(255, 159, 10, .16); color: #ffb340; }
  .go { flex: none; width: 16px; height: 16px; color: var(--pc-text-3); }
  .hd > .pair + .go { margin-left: auto; }
  .pc :global(i img) { width: 100%; height: 100%; object-fit: cover; display: block; border-radius: 50%; }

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

  .ch { position: relative; padding-top: 24px; margin-top: 10px; overflow: hidden; }
  /* Selebar grafik supaya geserannya cukup dengan transform persen. */
  .tipx { position: absolute; top: 0; left: 0; width: 100%; pointer-events: none; }
  .tip { position: absolute; top: 0; left: 0; transform: translateX(-50%); animation: mo-pop .4s var(--mo-spring) .55s backwards; font-size: 11px; font-weight: 600; padding: 2px 7px; border-radius: 6px; background: #fff; color: #000; white-space: nowrap; pointer-events: none; }
  .tip.off { background: var(--pc-warning); }
  .bars { position: relative; height: 84px; display: grid; grid-template-columns: repeat(var(--n), 1fr); grid-template-rows: 100%; align-items: end; gap: var(--gap); border-bottom: 1px solid var(--pc-surface-3); }
  .cb { align-self: end; border-radius: 3px 3px 0 0; background: rgba(255, 255, 255, .04); transition: height .4s var(--pc-ease); }
  .cb.dim { opacity: .45; }
  .tip small { margin-left: 6px; font-size: 10.5px; font-weight: 500; color: #555; }
  .cb { transition: height .4s var(--pc-ease), opacity .12s; }
  .cb.nil { background: var(--pc-surface-3); }
  .cb.base, .lg i.tx { background: var(--tx); }
  .cb.quote, .lg i.ty { background: var(--ty); }
  .cb.mix { background: linear-gradient(180deg, var(--ty) 0 var(--ys, 50%), var(--tx) var(--ys, 50%) 100%); transition: background .4s; }
  .mk { position: absolute; top: -6px; bottom: -1px; width: 2px; margin-left: -1px; background: #fff; border-radius: 1px; transform-origin: 50% 100%; animation: mo-gy .45s var(--mo-out) .45s backwards; }
  .mk.off { background: var(--pc-warning); }

  .ax { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 11px; color: var(--pc-text-3); margin-top: 6px; }
  .lg { display: inline-flex; align-items: center; gap: 5px; color: var(--pc-text-2); min-width: 0; overflow: hidden; white-space: nowrap; }
  .lg i { display: inline-block; width: 7px; height: 7px; border-radius: 2px; }
  .lg i + i, .lg i.ty { margin-left: 6px; }
  @media (max-width: 350px) { .st3 > div { padding: 0 8px; } .st3 b { font-size: 14px; } .pair { font-size: 15px; } }
  .tks { margin-top: 12px; }
  .tb { display: flex; height: 6px; border-radius: 99px; overflow: hidden; gap: 2px; margin-bottom: 8px; background: var(--pc-surface-2); }
  .tb i { display: block; height: 100%; }
  .tb i.tx { background: var(--tx); }
  .tb i.ty { flex: 1; background: var(--ty); transform-origin: 100% 50%; }
  .tr { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr) minmax(0, .85fr); gap: 8px; align-items: center; padding: 7px 0; }
  .tr + .tr { border-top: .5px solid var(--pc-separator); }
  .tr.th { padding: 0 0 4px; font-size: 11px; color: var(--pc-text-3); }
  .tr > span:nth-child(n+2) { text-align: right; min-width: 0; }
  .tr b { font-size: 14px; font-weight: 600; }
  .tr span.num b, .tr span.num small { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .tr small { font-size: 11px; color: var(--pc-text-2); }
  .tr span.num:last-child { font-size: 13px; color: var(--pc-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .tn { display: flex; align-items: center; gap: 7px; min-width: 0; }
  .tl { min-width: 0; display: flex; flex-direction: column; }
  .tl b, .tl small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tn i { flex: none; width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; overflow: hidden; font: 700 10px/1 var(--pc-font); font-style: normal; color: #fff; }
  .tn i.tx { background: var(--tx); }
  .tn i.ty { background: linear-gradient(135deg, #9945FF, #14F195); }
  .tk.sk-box { border-radius: 11px; }
  .st.sk { background: none; }
  .bars.sk-box { border-bottom-color: transparent; border-radius: 8px; }
</style>
