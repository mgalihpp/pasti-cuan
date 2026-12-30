<script>
  // Halaman grafik harga: arg = "sol" (harga SOL) atau alamat pool DLMM posisi aktif.
  // Candle dari API data Meteora (gratis). Titik terakhir ikut harga live (Jupiter untuk SOL, harga aktif pool untuk posisi).
  import { onMount } from "svelte";
  import { st, wallets, money, compact, curOk, getOhlcv, getPool, getSolStats } from "../lib/store.svelte.js";
  import { fmt, pxParts, pxStr, SOL_POOL } from "../lib/logic.js";
  import { marquee } from "../lib/marquee.js";
  import { IC_SOL } from "../lib/icons.js";
  import { late } from "../lib/motion.js";
  import Pills from "./Pills.svelte";
  import Roll from "./Roll.svelte";
  import Swap from "./Swap.svelte";
  import PosCard from "./PosCard.svelte";
  import Analitik from "./Analitik.svelte";
  import ExtremaMarkers from "./ExtremaMarkers.svelte";

  let { arg, from = "beranda" } = $props();

  const isSol = $derived(arg === "sol");
  const addr = $derived(isSol ? SOL_POOL : arg);
  // Posisi aktif di pool ini (gabungan semua wallet akun).
  const q = $derived(isSol ? null : wallets().flatMap((w) => st.S.dl[w.a]?.pools || []).find((p) => p.addr === arg) || null);
  let info = $state(null); // cadangan nama token kalau posisi belum/tidak termuat
  const sx = $derived(q?.x || info?.x || st.pm[arg]?.x || "");
  const sy = $derived(q?.y || info?.y || st.pm[arg]?.y || "");
  const isPro = $derived(!!(q?.pro || info?.pro || st.pm[arg]?.pro));
  const ix = $derived(q?.ix || st.ic[st.pm[arg]?.mx] || null);
  const iy = $derived(q?.iy || st.ic[st.pm[arg]?.my] || null);
  let bad = $state({});

  const RANGES_SOL = [["1H", 1], ["7H", 7], ["1B", 30], ["3B", 90], ["1T", 365]];
  // Chart pool: 1 hari, 7 hari, 1 bulan, Semua (0 = sejak pool dibuat, maks 2 tahun).
  const RANGES_POOL = [["1H", 1], ["7H", 7], ["1B", 30], ["Semua", 0]];
  const RANGES = $derived(isSol ? RANGES_SOL : RANGES_POOL);
  const TF = { 1: "30m", 7: "2h", 30: "12h", 90: "24h", 365: "24h" };
  const RTXT = { 1: "24 jam terakhir", 7: "7 hari terakhir", 30: "30 hari terakhir", 90: "3 bulan terakhir", 365: "1 tahun terakhir", 0: "sejak pool dibuat" };
  let range = $state(1);
  // Rentang "Semua": umur pool dalam hari (cadangan 365 sebelum info pool termuat).
  const allDays = $derived(Math.min(730, Math.max(2, Math.ceil(info?.at ? (Date.now() - info.at) / 864e5 : 365) + 1)));
  const spanDays = $derived(range === 0 ? allDays : range);
  const spanTf = $derived(range === 0 ? (allDays <= 7 ? "2h" : allDays <= 45 ? "12h" : "24h") : TF[range]);

  let candles = $state(null);
  let err = $state(false);
  let tok = 0;
  async function load() {
    const my = ++tok, a = addr, d = spanDays, tf = spanTf;
    err = false;
    try {
      const rows = await getOhlcv(a, tf, d);
      if (my === tok) candles = rows;
    } catch (_) { if (my === tok) { err = !candles; } }
  }
  $effect(() => { void addr; void spanDays; void spanTf; candles = null; load(); });
  $effect(() => {
    const a = arg;
    info = null; bad = {}; range = 1;
    if (a !== "sol") loadPool(a);
  });
  function loadPool(a) { getPool(a).then((p) => { if (arg === a) info = p; }).catch(() => {}); }
  // Statistik pasar (hanya halaman SOL).
  let stats = $state(null);
  let statsErr = $state(false);
  async function loadStats() {
    try { stats = await getSolStats(); statsErr = false; } catch (_) { statsErr = !stats; }
  }
  $effect(() => { if (isSol) loadStats(); });
  const big = (v) => (curOk() ? compact(v) : "$" + new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(v));
  const qty = (v) => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(v);
  const statRows = $derived.by(() => {
    if (!stats) return [];
    const s = stats;
    return [
      ["Kapitalisasi pasar", s.mcap && big(s.mcap), s.rank && "#" + s.rank],
      ["FDV", s.fdv && big(s.fdv)],
      ["Volume 24 jam", s.vol && big(s.vol)],
      ["Tertinggi 24 jam", s.hi && money(s.hi)],
      ["Terendah 24 jam", s.lo && money(s.lo)],
      ["ATH", s.ath && money(s.ath), s.athPct != null && pc(s.athPct), s.athPct != null && cl(s.athPct)],
      ["Suplai beredar", s.circ && qty(s.circ)],
      ["Total suplai", s.total && qty(s.total)],
      ["Likuiditas", s.liq && big(s.liq)],
      ["Holder", s.holders && qty(s.holders)],
    ].filter((r) => r[1]);
  });

  // Analitik dan kartu posisi berat dihitung: dipasang setelah halaman selesai bergeser masuk supaya geserannya mulus.
  let settled = $state(false);
  onMount(() => {
    const t = setTimeout(() => (settled = true), 420);
    const iv = setInterval(() => { if (!document.hidden) { load(); if (isSol) loadStats(); else loadPool(arg); } }, 60000);
    return () => (clearInterval(iv), clearTimeout(t));
  });

  // Harga live sekarang: dipasang sebagai titik terakhir.
  const livePx = $derived(isSol ? st.S.price : q?.px ?? info?.px ?? null);
  const rows = $derived.by(() => {
    if (!candles) return [];
    const r = candles.map((x) => ({ t: x.t, v: x.c, vol: x.vol, up: x.c >= x.o }));
    const now = Date.now();
    if (livePx > 0 && r.length && now - r[r.length - 1].t > 30000) r.push({ t: now, v: livePx, live: true });
    return r;
  });
  const n = $derived(rows.length);

  // Range harga posisi (dari bin terendah sampai tertinggi), sama dengan kartu posisi.
  const band = $derived.by(() => {
    if (!q?.bins?.length || q.px == null || q.act == null) return null;
    const lo = Math.min(...q.bins.map((b) => b.lo)), hi = Math.max(...q.bins.map((b) => b.hi));
    const px = (id) => q.px * Math.pow(1 + (q.pro ? 1 : q.bin || 0) / 10000, id - q.act);
    return { a: px(lo), b: px(hi) };
  });

  // ----- geometri -----
  const W = 420, H = 238, PAD = 6, TOP = 22, BOT = 22, VB = 44, LO = 18; // LO: ruang label "terendah"
  const UP = "#30D158", DN = "#FF6961", AX = "#8493a8", GRID = "#2C2C2E", BAND = "#409CFF";
  const uid = Math.random().toString(36).slice(2, 8);
  const x = (i) => PAD + (i * (W - 2 * PAD)) / Math.max(n - 1, 1);
  const g = $derived.by(() => {
    if (n < 2) return null;
    const pts = rows.map((r) => r.v);
    const pmn = Math.min(...pts), pmx = Math.max(...pts);
    const all = band ? [...pts, band.a, band.b] : pts;
    const mn = Math.min(...all), mx = Math.max(...all), rg = mx - mn || mx * 0.01 || 1;
    const lo = mn - rg * 0.04, hi = mx + rg * 0.04;
    const y = (v) => TOP + (1 - (v - lo) / (hi - lo)) * (H - TOP - BOT - LO);
    const d = pts.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1)).join(" ");
    // Garis harga awal rentang jadi batas: di atasnya hijau, di bawahnya merah (seperti grafik PnL).
    const y0 = y(pts[0]);
    const fill = d + ` L${x(n - 1)} ${y0} L${x(0)} ${y0} Z`;
    // Batang volume per candle di bawah garis harga (halaman posisi).
    let bars = null;
    if (!isSol) {
      const vm = Math.max(...rows.map((r) => r.vol || 0));
      if (vm > 0) {
        const bw = Math.max(1.5, ((W - 2 * PAD) / Math.max(n - 1, 1)) * 0.62);
        bars = rows.map((r, i) => (r.vol > 0 ? { x: x(i) - bw / 2, w: bw, h: Math.max(1, (r.vol / vm) * (VB - 10)), up: r.up } : null));
      }
    }
    return { pts, y, d, y0, fill, pmn, pmx, bars };
  });

  // ----- angka di atas grafik (ikut titik yang disentuh) -----
  let hi = $state(null);
  let svgEl = $state(null);
  let hideT = null;
  const cur = $derived(Math.min(hi ?? n - 1, n - 1));
  const v0 = $derived(n ? rows[0].v : 0);
  const vc = $derived(n ? rows[cur].v : 0);
  const pct = $derived(v0 ? (vc / v0 - 1) * 100 : 0);
  const col = $derived(pct >= 0 ? UP : DN);
  const cl = (v) => (v >= 0 ? "up" : "dn");
  const pc = (v) => (v >= 0 ? "+" : "−") + fmt(Math.abs(v), 2) + "%";
  const chg = $derived(isSol ? (vc - v0 >= 0 ? "+" : "−") + money(Math.abs(vc - v0)) + " (" + pc(pct) + ")" : pc(pct));
  const lbl = (v) => (isSol ? money(v) : pxStr(v));
  const when = (t) => new Date(t).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const lab = (t) => (spanDays <= 1 ? new Date(t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : new Date(t).toLocaleDateString("id-ID", { day: "numeric", month: "short" }));
  const usdC = (v) => (curOk() ? compact(v) : "$" + new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v));
  const whenTxt = $derived(hi == null ? RTXT[range] : rows[hi] ? when(rows[hi].t) + (rows[hi].live ? " · live" : g?.bars && rows[hi].vol != null ? " · vol " + usdC(rows[hi].vol) : "") : "");
  // Pertahankan ruang volume sejak loading agar tinggi grafik pool tetap sama.
  const HH = $derived(isSol ? H : H + VB);
  // Empat kotak selalu dirender (kerangka selama info pool belum datang) supaya halaman tidak bergeser.
  const poolRows = $derived(isSol ? [] : !info ? [["Volume 24 jam", "$0.0M"], ["Volume 1 jam", "$000K"], ["TVL", "$000K"], ["Fee 24 jam", "$0.0K"]] : [
    ["Volume 24 jam", info.vol24 != null && usdC(info.vol24)],
    ["Volume 1 jam", info.vol1 != null && usdC(info.vol1)],
    ["TVL", info.tvl != null && usdC(info.tvl)],
    ["Fee 24 jam", info.fee24 != null && usdC(info.fee24), info.apr != null && fmt(info.apr, 2) + "%"],
  ]);

  function idxAt(ev) {
    const rc = svgEl.getBoundingClientRect();
    const px = ((ev.clientX - rc.left) / rc.width) * W;
    const i = Math.round((px - PAD) / ((W - 2 * PAD) / Math.max(n - 1, 1)));
    return Math.max(0, Math.min(n - 1, i));
  }
  function show(ev) { if (!n) return; clearTimeout(hideT); hi = idxAt(ev); }
  function hide() { hi = null; }
  function onLeave(ev) { if (ev.pointerType === "mouse") hide(); }
  function onUp(ev) { if (ev.pointerType !== "mouse") { clearTimeout(hideT); hideT = setTimeout(hide, 1800); } }
  function pick(v) { hi = null; range = v; }
  let sy0 = $state(0);
  const still = $derived(hi != null);
</script>

{#snippet price(v)}
  {@const p = pxParts(v)}
  <Roll pop {still} value={p.a} />{#if p.z}<sub>{p.z}</sub><Roll pop {still} value={p.b} />{/if}
{/snippet}

<svelte:window bind:scrollY={sy0} />
<div class="bkbar" class:sc={sy0 > 46}><a class="bk" href="#{from}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>{from === "pool" ? "Pool" : "Beranda"}</a></div>
<div class="lt"><div class="tt">
  {#if isSol}
    <span class="tk one" aria-hidden="true">{@html IC_SOL}</span><h1 use:marquee>SOL</h1>
  {:else if sx}
    <span class="tk" aria-hidden="true">
      <i class="tx">{#if ix && !bad.x}<img src={ix} alt="" onerror={() => (bad = { ...bad, x: true })} />{:else}{sx.slice(0, 1)}{/if}</i>
      <i class="ty">{#if iy && !bad.y}<img src={iy} alt="" onerror={() => (bad = { ...bad, y: true })} />{:else}{sy.slice(0, 1)}{/if}</i>
    </span><h1 use:marquee>{sx}/{sy}</h1>{#if isPro}<span class="pro">DLMM Pro</span>{/if}
  {:else}
    <span class="tk sk-box" aria-hidden="true"></span><h1><span class="sk">TOKEN/SOL</span></h1>
  {/if}
</div></div>

<div class="rk-hero" aria-busy={!g && !err}>
  {#if g}
    <span class="rk-big num">{#if isSol}<Roll pop {still} value={money(vc)} />{:else}{@render price(vc)}<span class="u">&nbsp;{sy}</span>{/if}</span>
    <div class="rk-sub num"><Swap {still} text={whenTxt} /></div>
    <div class="rk-chips num"><span class="rk-cp {cl(pct)}"><Roll pop {still} value={chg} /></span></div>
  {:else if err}
    <span class="rk-big num">--</span>
    <div class="rk-sub num">{RTXT[range]}</div>
    <div class="rk-chips num"></div>
  {:else}
    <span class="rk-big num"><span class="sk" style="min-width:200px">0.0000 SOL</span></span>
    <div class="rk-sub num"><span class="sk" style="min-width:140px">24 jam terakhir</span></div>
    <div class="rk-chips num"><span class="sk" style="min-width:110px">+0.00%</span></div>
  {/if}
</div>

<div class="rk-gd" data-mo><div class="rk-t full ch">
  {#if g}

    <svg class="ck-svg" role="img" aria-label="Grafik harga {isSol ? 'SOL' : sx + '/' + sy}, {RTXT[range]}" bind:this={svgEl} viewBox="0 0 {W} {HH}" style="touch-action:pan-y" onpointerdown={show} onpointermove={show} onpointerleave={onLeave} onpointerup={onUp} onpointercancel={onUp}>
      {#each [g.pmx, (g.pmx + g.pmn) / 2, g.pmn] as v, i}<line class="mo-gx" style:--b={i / 3} x1={PAD} x2={W - PAD} y1={g.y(v)} y2={g.y(v)} stroke={GRID} stroke-width="1" />{/each}
      {#if band}
        {@const ya = g.y(band.a)}
        {@const yb = g.y(band.b)}
        <rect class="mo-gx" x={PAD} y={Math.min(ya, yb)} width={W - 2 * PAD} height={Math.abs(ya - yb)} fill={BAND} opacity=".09" />
        <line class="mo-gx" x1={PAD} x2={W - PAD} y1={ya} y2={ya} stroke={BAND} stroke-width="1.2" stroke-dasharray="5 4" />
        <line class="mo-gx" x1={PAD} x2={W - PAD} y1={yb} y2={yb} stroke={BAND} stroke-width="1.2" stroke-dasharray="5 4" />
        <text class="mo-area" x={PAD + 2} y={yb - 5} fill={BAND} font-size="10.5">{pxStr(band.b)}</text>
        <text class="mo-area" x={PAD + 2} y={ya + 13} fill={BAND} font-size="10.5">{pxStr(band.a)}</text>
      {/if}
      <defs>
        <clipPath id="up-{uid}"><rect x="0" y="0" width={W} height={g.y0} /></clipPath>
        <clipPath id="dn-{uid}"><rect x="0" y={g.y0} width={W} height={H - g.y0} /></clipPath>
        <linearGradient id="gu-{uid}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={TOP} y2={g.y0}>
          <stop offset="0" stop-color={UP} stop-opacity=".30" /><stop offset="1" stop-color={UP} stop-opacity=".03" />
        </linearGradient>
        <linearGradient id="gd-{uid}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={H - BOT} y2={g.y0}>
          <stop offset="0" stop-color={DN} stop-opacity=".30" /><stop offset="1" stop-color={DN} stop-opacity=".03" />
        </linearGradient>
      </defs>
      <path class="mo-area" d={g.fill} fill="url(#gu-{uid})" clip-path="url(#up-{uid})" />
      <path class="mo-area" d={g.fill} fill="url(#gd-{uid})" clip-path="url(#dn-{uid})" />
      <line x1={PAD} x2={W - PAD} y1={g.y0} y2={g.y0} stroke="#48484A" stroke-dasharray="4 4" />
      {#if g.bars}
        <!-- Di atas 120 batang, semuanya tumbuh bersama supaya HP tidak menganimasikan ratusan elemen. -->
        <g class:mo-gy={n > 120}>{#each g.bars as b, i}{#if b}<rect class="vb" class:mo-gy={n <= 120} style:--b={i / n} x={b.x} y={H - BOT + VB - b.h} width={b.w} height={b.h} rx="1" fill={b.up ? UP : DN} opacity={hi == null || hi === i ? 0.55 : 0.25} />{/if}{/each}</g>
      {/if}
      <path class="mo-draw" pathLength="1" d={g.d} fill="none" stroke={UP} stroke-width="2.2" stroke-linejoin="round" clip-path="url(#up-{uid})" />
      <path class="mo-draw" pathLength="1" d={g.d} fill="none" stroke={DN} stroke-width="2.2" stroke-linejoin="round" clip-path="url(#dn-{uid})" />
      <ExtremaMarkers high={lbl(g.pmx)} low={lbl(g.pmn)} highX={x(g.pts.indexOf(g.pmx))} highY={g.y(g.pmx)} lowX={x(g.pts.indexOf(g.pmn))} lowY={g.y(g.pmn)} width={W} bottom={H - BOT} />
      {#if hi != null}<line class="mo-glide mo-fade" style:transform="translateX({x(hi)}px)" x1="0" x2="0" y1={TOP - 10} y2={HH - BOT} stroke={AX} stroke-dasharray="3 3" />{/if}
      <g class="mo-glide" style:transform="translate({x(cur)}px, {g.y(g.pts[cur])}px)">
        {#if hi == null}<circle r="9" fill={col} class={livePx > 0 ? "mo-ping" : "mo-pop"} opacity=".22" />{/if}
        <circle class="mo-pop" style="--wait:.7s" r="5" fill={col} stroke="#000" stroke-width="2" />
      </g>
      <text x={PAD} y={HH - 5} fill={AX} font-size="10.5">{lab(rows[0].t)}</text>
      <text x={W - PAD} y={HH - 5} fill={AX} font-size="10.5" text-anchor="end">{lab(rows[n - 1].t)}</text>
    </svg>
  {:else if err}
    <div class="fail" style="aspect-ratio:{W} / {HH}"><button class="btn g" type="button" onclick={load}>Coba lagi</button></div>
  {:else}
    <div class="sk-box" style="aspect-ratio:{W} / {HH}"></div>
  {/if}
  <Pills label="Rentang waktu" items={RANGES} value={range} onpick={pick} />
</div></div>

{#if isSol}
  <div class="rk-sec"><span>Statistik</span></div>
  {#if statRows.length}
    <div class="rk-gd" data-mo="pop" use:late>
      {#each statRows as [k, v, x, xc]}
        <div class="rk-t"><small>{k}</small><b class="num">{v}</b><em class="num {xc || ''}">{x || "\u00a0"}</em></div>
      {/each}
    </div>
  {:else if statsErr}
    <div class="grp"><div class="pad fail2"><button class="btn g" type="button" onclick={loadStats}>Coba lagi</button></div></div>
  {:else}
    <div class="rk-gd" aria-busy="true">
      {#each Array(10) as _}<div class="rk-t"><small><span class="sk">Kapitalisasi</span></small><b class="num"><span class="sk">$00.00B</span></b><em>&nbsp;</em></div>{/each}
    </div>
  {/if}
{/if}

{#if !isSol}
  <div class="rk-sec"><span>Pool</span></div>
  <div class="rk-gd" data-mo="side" aria-busy={!info} use:late>
    {#each poolRows as [k, v, x]}
      <div class="rk-t"><small>{k}</small><b class="num"><span class:sk={!info}>{v || "--"}</span></b><em class="num">{x || "\u00a0"}</em></div>
    {/each}
  </div>
{/if}

{#if !isSol && settled}<Analitik {addr} {info} hasPos={!!q} bins={q?.bins} />{/if}

{#if q && settled}
  <div class="rk-sec"><span>Posisi</span></div>
  <div use:late><PosCard {q} nolink /></div>
{/if}

<style>
  .bkbar { position: sticky; top: calc(var(--tick) + env(safe-area-inset-top)); z-index: 39; height: 44px; display: flex; align-items: center; background: var(--pc-bg); pointer-events: none; transition: background-color .18s; }
  .bkbar.sc { background: transparent; }
  .bk { display: inline-flex; align-items: center; gap: 1px; height: 44px; padding: 0 12px 0 10px; color: var(--pc-primary); font-size: 17px; line-height: 20px; pointer-events: auto; }
  .bk svg { flex: none; width: 17px; height: 17px; transition: translate .25s var(--mo-out); }
  .bk:active svg { translate: -4px 0; }
  .bk { --ix: 14px; --iy: 0; animation: mo-in .45s var(--mo-out) .1s backwards; }
  .vb { transition: opacity .15s; }
  .lt { padding-top: 0; }
  .tt { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .tt h1 { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pro { flex: none; font-size: 11px; font-weight: 650; letter-spacing: .02em; padding: 3px 7px; border-radius: 99px; }
  .tk { position: relative; width: 50px; height: 32px; flex: none; }
  .tk.one { width: 32px; display: grid; place-items: center; border-radius: 50%; background: var(--pc-surface-1); animation: mo-spin .55s var(--mo-out) backwards; }
  .tk.one :global(svg.ic) { width: 18px; height: 18px; margin: 0; }
  .tk.sk-box { border-radius: 16px; }
  .tk i { overflow: hidden; position: absolute; top: 0; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; font: 700 14px/1 var(--pc-font); font-style: normal; color: #fff; box-shadow: 0 0 0 2px var(--pc-bg); }
  .tk i { --iy: 0; animation: mo-in .5s var(--mo-spring) .12s backwards; }
  .tk .tx { --ix: 16px; left: 0; z-index: 1; background: #6A4FE8; }
  .tk .ty { --ix: -16px; left: 18px; background: linear-gradient(135deg, #9945FF, #14F195); }
  .tk img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .rk-big :global(sub) { font-size: .6em; vertical-align: -.25em; line-height: 0; margin: 0 1px; }
  .rk-big .u { font-size: 17px; font-weight: 600; color: var(--pc-text-2); letter-spacing: 0; }
  .ch { gap: 8px; padding: 10px 12px; }
  .fail { display: grid; place-items: center; border-radius: 8px; background: var(--pc-surface-2); }
  .fail .btn { width: auto; margin: 0; padding: 10px 18px; }
  .fail2 { display: grid; place-items: center; }
  .fail2 .btn { width: auto; margin: 0; padding: 10px 18px; }
  .rk-t em.up { color: var(--pc-success); }
  .rk-t em.dn { color: var(--pc-destructive); }
</style>
