<script>
  // Halaman grafik harga: arg = "sol" (harga SOL) atau alamat pool DLMM posisi aktif.
  // Candle dari API data Meteora (gratis). Titik terakhir ikut harga live (Jupiter untuk SOL, harga aktif pool untuk posisi).
  import { onMount } from "svelte";
  import { st, wallets, money, compact, getOhlcv, getPool } from "../lib/store.svelte.js";
  import { fmt, pxParts, pxStr, SOL_POOL } from "../lib/logic.js";
  import { IC_SOL } from "../lib/icons.js";
  import Seg from "./Seg.svelte";
  import PosCard from "./PosCard.svelte";

  let { arg } = $props();

  const isSol = $derived(arg === "sol");
  const addr = $derived(isSol ? SOL_POOL : arg);
  // Posisi aktif di pool ini (gabungan semua wallet akun).
  const q = $derived(isSol ? null : wallets().flatMap((w) => st.S.dl[w.a]?.pools || []).find((p) => p.addr === arg) || null);
  let info = $state(null); // cadangan nama token kalau posisi belum/tidak termuat
  const sx = $derived(q?.x || info?.x || "");
  const sy = $derived(q?.y || info?.y || "");
  let bad = $state({});

  const RANGES = [["1H", 1], ["7H", 7], ["1B", 30], ["3B", 90], ["1T", 365]];
  const TF = { 1: "5m", 7: "1h", 30: "4h", 90: "12h", 365: "24h" };
  const RTXT = { 1: "24 jam terakhir", 7: "7 hari terakhir", 30: "30 hari terakhir", 90: "3 bulan terakhir", 365: "1 tahun terakhir" };
  let range = $state(1);

  let candles = $state(null);
  let err = $state(false);
  let tok = 0;
  async function load() {
    const my = ++tok, a = addr, r = range;
    err = false;
    try {
      let rows = await getOhlcv(a, TF[r], r);
      if (rows.length < 2 && r === 1) rows = await getOhlcv(a, "30m", r);
      if (my === tok) candles = rows;
    } catch (_) { if (my === tok) { err = !candles; } }
  }
  $effect(() => { void addr; void range; candles = null; load(); });
  $effect(() => {
    const a = arg;
    info = null; bad = {};
    if (a !== "sol") getPool(a).then((p) => { if (arg === a) info = p; }).catch(() => {});
  });
  onMount(() => {
    const iv = setInterval(() => { if (!document.hidden) load(); }, 60000);
    return () => clearInterval(iv);
  });

  // Harga live sekarang: dipasang sebagai titik terakhir.
  const livePx = $derived(isSol ? st.S.price : q?.px ?? info?.px ?? null);
  const rows = $derived.by(() => {
    if (!candles) return [];
    const r = candles.map((x) => ({ t: x.t, v: x.c }));
    const now = Date.now();
    if (livePx > 0 && r.length && now - r[r.length - 1].t > 30000) r.push({ t: now, v: livePx, live: true });
    return r;
  });
  const n = $derived(rows.length);

  // Range harga posisi (dari bin terendah sampai tertinggi), sama dengan kartu posisi.
  const band = $derived.by(() => {
    if (!q?.bins?.length || q.px == null || q.act == null) return null;
    const lo = Math.min(...q.bins.map((b) => b.lo)), hi = Math.max(...q.bins.map((b) => b.hi));
    const px = (id) => q.px * Math.pow(1 + (q.bin || 0) / 10000, id - q.act);
    return { a: px(lo), b: px(hi) };
  });

  // ----- geometri -----
  const W = 420, H = 220, PAD = 6, TOP = 22, BOT = 22;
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
    const y = (v) => TOP + (1 - (v - lo) / (hi - lo)) * (H - TOP - BOT);
    const d = pts.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1)).join(" ");
    const area = d + ` L${x(n - 1)} ${H - BOT} L${x(0)} ${H - BOT} Z`;
    const up = pts[n - 1] >= pts[0];
    return { pts, y, d, area, pmn, pmx, col: up ? UP : DN };
  });

  // ----- angka di atas grafik (ikut titik yang disentuh) -----
  let hi = $state(null);
  let svgEl = $state(null);
  let hideT = null;
  const cur = $derived(Math.min(hi ?? n - 1, n - 1));
  const v0 = $derived(n ? rows[0].v : 0);
  const vc = $derived(n ? rows[cur].v : 0);
  const pct = $derived(v0 ? (vc / v0 - 1) * 100 : 0);
  const cl = (v) => (v >= 0 ? "up" : "dn");
  const pc = (v) => (v >= 0 ? "+" : "−") + fmt(Math.abs(v), 2) + "%";
  const chg = $derived(isSol ? (vc - v0 >= 0 ? "+" : "−") + money(Math.abs(vc - v0)) + " (" + pc(pct) + ")" : pc(pct));
  const lbl = (v) => (isSol ? compact(v) : pxStr(v));
  const when = (t) => new Date(t).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const lab = (t) => (range === 1 ? new Date(t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : new Date(t).toLocaleDateString("id-ID", { day: "numeric", month: "short" }));
  const whenTxt = $derived(hi == null ? RTXT[range] : rows[hi] ? when(rows[hi].t) + (rows[hi].live ? " · live" : "") : "");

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
</script>

{#snippet price(v)}
  {@const p = pxParts(v)}
  {p.a}{#if p.z}<sub>{p.z}</sub>{p.b}{/if}
{/snippet}

<a class="bk" href="#beranda"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>Beranda</a>
<div class="lt"><div class="tt">
  {#if isSol}
    <span class="tk one" aria-hidden="true">{@html IC_SOL}</span><h1>SOL</h1>
  {:else if sx}
    <span class="tk" aria-hidden="true">
      <i class="tx">{#if q?.ix && !bad.x}<img src={q.ix} alt="" onerror={() => (bad = { ...bad, x: true })} />{:else}{sx.slice(0, 1)}{/if}</i>
      <i class="ty">{#if q?.iy && !bad.y}<img src={q.iy} alt="" onerror={() => (bad = { ...bad, y: true })} />{:else}{sy.slice(0, 1)}{/if}</i>
    </span><h1>{sx}/{sy}</h1>
  {:else}
    <span class="tk sk-box" aria-hidden="true"></span><h1><span class="sk">TOKEN/SOL</span></h1>
  {/if}
</div></div>

<div class="grp"><div class="pad ck">
  {#if g}
    <div class="ck-head">
      <div class="ck-big num">{#if isSol}{money(vc)}{:else}{@render price(vc)}<span class="u">&nbsp;{sy}</span>{/if}</div>
      <div class="ck-sub num"><span class="ck-chip {cl(pct)}">{chg}</span><span>{whenTxt}</span></div>
    </div>

    <svg class="ck-svg" role="img" aria-label="Grafik harga {isSol ? 'SOL' : sx + '/' + sy}, {RTXT[range]}" bind:this={svgEl} viewBox="0 0 {W} {H}" style="touch-action:pan-y" onpointerdown={show} onpointermove={show} onpointerleave={onLeave} onpointerup={onUp} onpointercancel={onUp}>
      {#each [g.pmx, (g.pmx + g.pmn) / 2, g.pmn] as v}<line x1={PAD} x2={W - PAD} y1={g.y(v)} y2={g.y(v)} stroke={GRID} stroke-width="1" />{/each}
      {#if band}
        {@const ya = g.y(band.a)}
        {@const yb = g.y(band.b)}
        <rect x={PAD} y={Math.min(ya, yb)} width={W - 2 * PAD} height={Math.abs(ya - yb)} fill={BAND} opacity=".09" />
        <line x1={PAD} x2={W - PAD} y1={ya} y2={ya} stroke={BAND} stroke-width="1.2" stroke-dasharray="5 4" />
        <line x1={PAD} x2={W - PAD} y1={yb} y2={yb} stroke={BAND} stroke-width="1.2" stroke-dasharray="5 4" />
        <text x={PAD + 2} y={yb - 5} fill={BAND} font-size="10.5">{pxStr(band.b)}</text>
        <text x={PAD + 2} y={ya + 13} fill={BAND} font-size="10.5">{pxStr(band.a)}</text>
      {/if}
      <defs>
        <linearGradient id="ga-{uid}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={TOP} y2={H - BOT}>
          <stop offset="0" stop-color={g.col} stop-opacity=".30" /><stop offset="1" stop-color={g.col} stop-opacity=".02" />
        </linearGradient>
      </defs>
      <path d={g.area} fill="url(#ga-{uid})" />
      <path d={g.d} fill="none" stroke={g.col} stroke-width="2.2" stroke-linejoin="round" />
      <text x={W - PAD} y={g.y(g.pmx) - 6} fill={AX} font-size="10.5" text-anchor="end">tertinggi {lbl(g.pmx)}</text>
      {#if g.y(g.pmn) + 14 < H - BOT - 2}<text x={W - PAD} y={g.y(g.pmn) + 14} fill={AX} font-size="10.5" text-anchor="end">terendah {lbl(g.pmn)}</text>{/if}
      {#if hi != null}
        <line x1={x(hi)} x2={x(hi)} y1={TOP - 10} y2={H - BOT} stroke={AX} stroke-dasharray="3 3" />
      {:else}
        <circle r="9" fill={g.col} opacity=".22" cx={x(cur)} cy={g.y(g.pts[cur])} />
      {/if}
      <circle r="5" fill={g.col} stroke="#000" stroke-width="2" cx={x(cur)} cy={g.y(g.pts[cur])} />
      <text x={PAD} y={H - 5} fill={AX} font-size="10.5">{lab(rows[0].t)}</text>
      <text x={W - PAD} y={H - 5} fill={AX} font-size="10.5" text-anchor="end">{lab(rows[n - 1].t)}</text>
    </svg>
  {:else if err}
    <div class="ck-head"><div class="ck-big num">--</div><div class="ck-sub num"><span>{RTXT[range]}</span></div></div>
    <div class="fail" style="aspect-ratio:{W} / {H}"><button class="btn g" type="button" onclick={load}>Coba lagi</button></div>
  {:else}
    <div class="ck-head" aria-busy="true"><div class="ck-big num"><span class="sk" style="min-width:170px">0.0000 SOL</span></div><div class="ck-sub num"><span class="sk" style="min-width:210px">+0.00% 24 jam terakhir</span></div></div>
    <div class="sk-box" style="aspect-ratio:{W} / {H}"></div>
  {/if}
  <Seg small label="Rentang waktu" items={RANGES} value={range} onpick={pick} />
</div></div>

{#if q}
  <h2>Posisi</h2>
  <PosCard {q} nolink />
{/if}

<style>
  .bk { display: inline-flex; align-items: center; gap: 2px; min-height: 44px; padding: 0 12px 0 8px; margin-top: 4px; color: var(--pc-primary); font-size: 17px; }
  .bk svg { width: 22px; height: 22px; }
  .lt { padding-top: 0; }
  .tt { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .tt h1 { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tk { position: relative; width: 50px; height: 32px; flex: none; }
  .tk.one { width: 32px; display: grid; place-items: center; border-radius: 50%; background: var(--pc-surface-1); }
  .tk.one :global(svg.ic) { width: 18px; height: 18px; margin: 0; }
  .tk.sk-box { border-radius: 16px; }
  .tk i { overflow: hidden; position: absolute; top: 0; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; font: 700 14px/1 var(--pc-font); font-style: normal; color: #fff; box-shadow: 0 0 0 2px var(--pc-bg); }
  .tk .tx { left: 0; z-index: 1; background: #6A4FE8; }
  .tk .ty { left: 18px; background: linear-gradient(135deg, #9945FF, #14F195); }
  .tk img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .ck-big sub { font-size: .6em; vertical-align: -.25em; line-height: 0; margin: 0 1px; }
  .ck-big .u { font-size: 17px; font-weight: 600; color: var(--pc-text-2); letter-spacing: 0; }
  .fail { display: grid; place-items: center; border-radius: 8px; background: var(--pc-surface-2); }
  .fail .btn { width: auto; margin: 0; padding: 10px 18px; }
</style>
