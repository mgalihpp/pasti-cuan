<script>
  import { st, vrows, depFor, curOk, curName, usd as _usd, sgn as _sgn, sSgn as _sSgn, pnlSol, compact, mask } from "../lib/store.svelte.js";
  const usd = (n) => mask(_usd(n));
  const sgn = (n) => mask(_sgn(n));
  const sSgn = (n) => mask(_sSgn(n));
  import { fmt } from "../lib/logic.js";
  import Seg from "./Seg.svelte";

  // h: tinggi area grafik (viewBox), lebih kecil untuk tata letak ringkas.
  let { h = 214, lite = false } = $props();
  import Pills from "./Pills.svelte";
  import ExtremaMarkers from "./ExtremaMarkers.svelte";
  import Roll from "./Roll.svelte";
  import Swap from "./Swap.svelte";

  // Pilihan: jenis (Saldo | PnL | Banding) + satuan (uang | SOL) -> mode usd | pnlT | pnlS | sol | cmp
  let kind = $state("saldo");
  let unit = $state("usd");
  const mode = $derived(kind === "cmp" ? "cmp" : kind === "saldo" ? (unit === "usd" ? "usd" : "sol") : unit === "usd" ? "pnlT" : "pnlS");

  let hi = $state(null);
  let svgEl = $state(null);
  let hideT = null;

  const CU = "#409CFF", CS = "#BF5AF2", UP = "#30D158", DN = "#FF6961", AX = "#8493a8", GRID = "#2C2C2E";
  const RANGES = [["1H", 1], ["7H", 7], ["1B", 30], ["1T", 365], ["Semua", 0]];
  const RTXT = { 1: "24 jam terakhir", 7: "7 hari terakhir", 30: "30 hari terakhir", 365: "1 tahun terakhir", 0: "sejak awal" };
  let range = $state(0);
  const H24 = 864e5;
  const lab = (r) => (r.t ? new Date(r.t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : new Date(r.d).toLocaleDateString("id-ID", { day: "numeric", month: "short" }));
  const when = (r) => (r.t ? new Date(r.t).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : new Date(r.d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }));
  const wibDay = (t) => new Date(t + 7 * 3600e3).toISOString().slice(0, 10);
  // Baris harian + titik terakhir yang selalu terbaru: baris "hari ini" live (wallet + DLMM + harga sekarang).
  // Kalau data live belum masuk, pakai sampel intraday terakhir yang lebih baru dari laporan harian terakhir.
  const all = $derived.by(() => {
    const v = vrows();
    const last = v[v.length - 1];
    if (!last || last.live) return v;
    const s = st.intra[st.intra.length - 1];
    const d = s ? wibDay(s.t) : "";
    if (!s || d <= last.d) return v;
    const u = s.sol * s.price, dep = depFor(d, last), pd = u - last.usd - dep;
    return [...v, { d, sol: s.sol, price: s.price, usd: u, pnlD: pd, pnlT: last.pnlT + pd, dep }];
  });
  const live = $derived(all.length && all[all.length - 1].live ? all[all.length - 1] : null);
  const rows = $derived.by(() => {
    if (range === 1 && all.length) {
      // 24 jam terakhir: sampel intraday + titik live sekarang di ujung.
      const ref = live || all[all.length - 1];
      const end = live ? Date.now() : st.intra.length ? st.intra[st.intra.length - 1].t : 0;
      const pts = st.intra.filter((x) => x.t >= end - H24 && x.t < end).map((x) => ({ t: x.t, sol: x.sol, price: x.price }));
      if (live) pts.push({ t: end, sol: live.sol, price: live.price });
      if (pts.length >= 2) return pts.map((x) => { const u = x.sol * x.price; return { t: x.t, d: new Date(x.t).toISOString(), sol: x.sol, price: x.price, usd: u, pnlD: null, pnlT: ref.pnlT + u - ref.usd, fee: 0 }; });
    }
    if (!range || all.length < 3) return all;
    const cut = new Date(all[all.length - 1].d).getTime() - range * 864e5;
    const f = all.filter((r) => new Date(r.d).getTime() >= cut);
    return f.length >= 2 ? f : all.slice(-2);
  });
  const n = $derived(rows.length);
  const val = (r) => (mode === "pnlS" ? pnlSol(r) : r[mode]);
  const pc = (v) => (v >= 0 ? "+" : "-") + fmt(Math.abs(v), 1) + "%";
  const cl = (v) => (v >= 0 ? "up" : "dn");

  const uid = Math.random().toString(36).slice(2, 8);
  const dotCol = (i) => (series.pv[i] >= 0 ? UP : DN);

  function pick(fn) { hi = null; fn(); }
  // Garis digambar ulang hanya saat pilihannya berganti, bukan tiap data baru masuk.
  const drawKey = $derived(mode + range);
  const still = $derived(hi != null);

  // ----- geometri grafik -----
  // svelte-ignore state_referenced_locally
  const W = 420, H = h, PAD = 6, TOP = 22, BOT = 22, LO = 18; // LO: ruang label "terendah"
  const x = (i) => PAD + (i * (W - 2 * PAD)) / Math.max(n - 1, 1);

  const series = $derived.by(() => {
    if (!n || mode === "cmp") return null;
    const pts = rows.map(val);
    const mn = Math.min(...pts), mx = Math.max(...pts), rg = mx - mn || 1;
    const y = (v) => TOP + (1 - (v - mn) / rg) * (H - TOP - BOT - LO);
    const d = pts.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1)).join(" ");
    const area = d + ` L${x(n - 1)} ${H - BOT} L${x(0)} ${H - BOT} Z`;
    // Hijau = lagi profit, merah = lagi rugi (PnL total di titik itu).
    // Mode PnL: garis $0 jadi batas (atas/bawah). Mode Saldo: batasnya di tanggal PnL total nyebrang 0 (kiri/kanan),
    // jadi deposit nggak bikin hijau.
    const pnlMode = mode === "pnlT" || mode === "pnlS";
    const pv = pnlMode ? pts : rows.map((r) => (mode === "usd" ? r.pnlT : pnlSol(r)));
    const y0 = Math.max(TOP, Math.min(H - BOT, y(0)));
    let up, dn, fill, g;
    if (pnlMode) {
      up = [[0, 0, W, y0]]; dn = [[0, y0, W, H - y0]];
      fill = d + ` L${x(n - 1)} ${y0} L${x(0)} ${y0} Z`;
      g = { u: [TOP, y0], d: [H - BOT, y0] };
    } else {
      up = []; dn = [];
      let a = 0, pos = pv[0] >= 0;
      const push = (b) => (pos ? up : dn).push([a, 0, b - a, H]);
      for (let i = 1; i < n; i++) {
        if (pv[i] >= 0 === pos) continue;
        const c = x(i - 1) + ((x(i) - x(i - 1)) * pv[i - 1]) / (pv[i - 1] - pv[i]);
        push(c); a = c; pos = !pos;
      }
      push(W);
      fill = area;
      g = { u: [TOP, H - BOT], d: [TOP, H - BOT] };
    }
    const lbl = (v) => mask(mode === "sol" ? fmt(v, 2) : mode === "pnlS" ? (v >= 0 ? "+" : "-") + fmt(Math.abs(v), 2) : compact(v, 0));
    return { pts, pv, y, d, mx, mn, lbl, up, dn, fill, g, y0, zero: pnlMode && mn < 0 && mx > 0 };
  });

  const cmp = $derived.by(() => {
    if (!n || mode !== "cmp") return null;
    const u0 = rows[0].usd, s0 = rows[0].sol;
    const A = rows.map((r) => (r.usd / u0 - 1) * 100), B = rows.map((r) => (r.sol / s0 - 1) * 100);
    const all = [...A, ...B, 0], mn = Math.min(...all), mx = Math.max(...all), rg = mx - mn || 1;
    const y = (v) => TOP + (1 - (v - mn) / rg) * (H - TOP - BOT);
    const path = (a) => a.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1)).join(" ");
    return { A, B, y, pa: path(A), pb: path(B) };
  });

  // ----- angka besar di atas grafik (ikut titik yang disentuh) -----
  const cur = $derived(Math.min(hi ?? n - 1, n - 1));
  const head = $derived.by(() => {
    if (!n) return null;
    const r = rows[cur];
    if (mode === "cmp") {
      const a = cmp.A[cur], b = cmp.B[cur], g = a - b;
      return { cmp: true, a, b, g };
    }
    const v0 = val(rows[0]), v = val(r), dl = v - v0;
    let big, chg;
    if (mode === "usd") { big = usd(v); chg = sgn(dl) + (v0 ? " (" + pc((dl / v0) * 100) + ")" : ""); }
    else if (mode === "sol") { big = mask(fmt(v, 4)) + " SOL"; chg = mask((dl >= 0 ? "+" : "-") + fmt(Math.abs(dl), 4)) + " SOL" + (v0 ? " (" + pc((dl / v0) * 100) + ")" : ""); }
    else if (mode === "pnlT") { big = sgn(v); chg = sgn(dl); }
    else { big = sSgn(v); chg = sSgn(dl); }
    return { cmp: false, big, chg, dl, colorBig: mode === "pnlT" || mode === "pnlS" ? cl(v) : "" };
  });
  const whenTxt = $derived(hi == null ? RTXT[range] : rows[hi] ? when(rows[hi]) + (rows[hi].auto ? " ⚡" : "") + (hi === n - 1 && live ? " · live" : "") : "");

  // ----- sentuh / geser -----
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
</script>

{#if lite}
<div class="ck-lt">
  <Pills label="Jenis grafik" items={[["Saldo", "saldo"], ["PnL", "pnl"], ["Banding", "cmp"]]} value={kind} onpick={(v) => pick(() => (kind = v))} />
  <Pills label="Satuan" items={[[curOk() ? "Rp" : "$", "usd"], ["SOL", "sol"]]} value={unit} disabled={kind === "cmp"} onpick={(v) => pick(() => (unit = v))} />
</div>
{:else}
<div class="ck-row">
  <Seg label="Jenis grafik" items={[["Saldo", "saldo"], ["PnL", "pnl"], ["Banding", "cmp"]]} value={kind} onpick={(v) => pick(() => (kind = v))} />
  <Seg label="Satuan" items={[[curOk() ? "Rp" : "$", "usd"], ["SOL", "sol"]]} value={unit} disabled={kind === "cmp"} onpick={(v) => pick(() => (unit = v))} />
</div>
{/if}

{#if n && head}
  <div class="ck-head" class:compact-head={lite} class:compare-head={head.cmp}>
    {#if head.cmp}
      <div class="ck-big two num">
        <span><i style="background:{CU}"></i>{curName()} <span class={cl(head.a)}><Roll pop {still} value={pc(head.a)} /></span></span>
        <span><i style="background:{CS}"></i>SOL <span class={cl(head.b)}><Roll pop {still} value={pc(head.b)} /></span></span>
      </div>
      <div class="ck-sub num"><span class="ck-chip {cl(head.g)}"><Swap {still} text="{head.g >= 0 ? curName() : 'SOL'} unggul {fmt(Math.abs(head.g), 1)} poin" /></span><span><Swap {still} text={whenTxt} /></span></div>
    {:else}
      <div class="ck-big num {head.colorBig}"><Roll pop {still} value={head.big} /></div>
      <div class="ck-sub num"><span class="ck-chip {cl(head.dl)}"><Roll pop {still} value={head.chg} /></span><span><Swap {still} text={whenTxt} /></span></div>
    {/if}
  </div>

  <svg class="ck-svg" role="img" aria-label="Grafik, {RTXT[range]}" bind:this={svgEl} viewBox="0 0 {W} {H}" style="touch-action:pan-y" onpointerdown={show} onpointermove={show} onpointerleave={onLeave} onpointerup={onUp} onpointercancel={onUp}>
    {#if mode === "cmp" && cmp}
      <line x1={PAD} x2={W - PAD} y1={cmp.y(0)} y2={cmp.y(0)} stroke="#38383A" stroke-dasharray="4 4" />
      <text x={PAD} y={cmp.y(0) - 5} fill={AX} font-size="10.5">0%</text>
      {#key drawKey}
        <path class="mo-draw" pathLength="1" d={cmp.pa} fill="none" stroke={CU} stroke-width="2.2" stroke-linejoin="round" />
        <path class="mo-draw" pathLength="1" style="animation-delay:.15s" d={cmp.pb} fill="none" stroke={CS} stroke-width="2.2" stroke-linejoin="round" />
      {/key}
      {#if hi != null}<line class="mo-glide mo-fade" style:transform="translateX({x(hi)}px)" x1="0" x2="0" y1={TOP - 10} y2={H - BOT} stroke={AX} stroke-dasharray="3 3" />{/if}
      {#each [[CU, cmp.A], [CS, cmp.B]] as [c, a]}
        <g class="mo-glide" style:transform="translate({x(cur)}px, {cmp.y(a[cur])}px)"><circle class="mo-pop" style="--wait:.7s" r="4.5" fill={c} stroke="#000" stroke-width="2" /></g>
      {/each}
    {:else if series}
      {#each [series.mx, (series.mx + series.mn) / 2, series.mn] as g, i}<line class="mo-gx" style:--b={i / 3} x1={PAD} x2={W - PAD} y1={series.y(g)} y2={series.y(g)} stroke={GRID} stroke-width="1" />{/each}
      <defs>
        <clipPath id="up-{uid}">{#each series.up as [rx, ry, rw, rh]}<rect x={rx} y={ry} width={rw} height={rh} />{/each}</clipPath>
        <clipPath id="dn-{uid}">{#each series.dn as [rx, ry, rw, rh]}<rect x={rx} y={ry} width={rw} height={rh} />{/each}</clipPath>
        <linearGradient id="gu-{uid}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={series.g.u[0]} y2={series.g.u[1]}>
          <stop offset="0" stop-color={UP} stop-opacity=".32" /><stop offset="1" stop-color={UP} stop-opacity=".03" />
        </linearGradient>
        <linearGradient id="gd-{uid}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={series.g.d[0]} y2={series.g.d[1]}>
          <stop offset="0" stop-color={DN} stop-opacity=".32" /><stop offset="1" stop-color={DN} stop-opacity=".03" />
        </linearGradient>
      </defs>
      {#key drawKey}
        <path class="mo-area" d={series.fill} fill="url(#gu-{uid})" clip-path="url(#up-{uid})" />
        <path class="mo-area" d={series.fill} fill="url(#gd-{uid})" clip-path="url(#dn-{uid})" />
      {/key}
      {#if series.zero}<line x1={PAD} x2={W - PAD} y1={series.y0} y2={series.y0} stroke="#48484A" stroke-dasharray="4 4" />{/if}
      {#key drawKey}
        <path class="mo-draw" pathLength="1" d={series.d} fill="none" stroke={UP} stroke-width="2.2" stroke-linejoin="round" clip-path="url(#up-{uid})" />
        <path class="mo-draw" pathLength="1" d={series.d} fill="none" stroke={DN} stroke-width="2.2" stroke-linejoin="round" clip-path="url(#dn-{uid})" />
        <ExtremaMarkers high={series.lbl(series.mx)} low={series.lbl(series.mn)} highX={x(series.pts.indexOf(series.mx))} highY={series.y(series.mx)} lowX={x(series.pts.indexOf(series.mn))} lowY={series.y(series.mn)} width={W} bottom={H - BOT} />
      {/key}
      {#if hi != null}<line class="mo-glide mo-fade" style:transform="translateX({x(hi)}px)" x1="0" x2="0" y1={TOP - 10} y2={H - BOT} stroke={AX} stroke-dasharray="3 3" />{/if}
      <g class="mo-glide" style:transform="translate({x(cur)}px, {series.y(series.pts[cur])}px)">
        {#if hi == null}<circle r="9" fill={dotCol(cur)} class={live ? "mo-ping" : "mo-pop"} opacity=".22" />{/if}
        <circle class="mo-pop" style="--wait:.7s" r="5" fill={dotCol(cur)} stroke="#000" stroke-width="2" />
      </g>
    {/if}
    <text x={PAD} y={H - 5} fill={AX} font-size="10.5">{lab(rows[0])}</text>
    <text x={W - PAD} y={H - 5} fill={AX} font-size="10.5" text-anchor="end">{lab(rows[n - 1])}</text>
  </svg>

  {#if lite}<Pills label="Rentang waktu" items={RANGES} value={range} onpick={(v) => pick(() => (range = v))} />{:else}<Seg small label="Rentang waktu" items={RANGES} value={range} onpick={(v) => pick(() => (range = v))} />{/if}
{:else}
  <div class="ck-head" class:compact-head={lite} aria-busy="true"><div class="ck-big num"><span class="sk" style:min-width={lite ? "96px" : "170px"}>$000.00</span></div><div class="ck-sub num"><span class="sk" style:min-width={lite ? "150px" : "210px"}>+$00.00 (+00.0%)</span></div></div>
  <div class="sk-box" style="aspect-ratio:{W} / {H}"></div>
  {#if lite}<Pills disabled label="Rentang waktu" items={RANGES} value={range} onpick={() => {}} />{:else}<Seg small disabled label="Rentang waktu" items={RANGES} value={0} onpick={() => {}} />{/if}
{/if}

<style>
  .ck-lt { display: flex; justify-content: space-between; align-items: center; gap: 4px 8px; min-height: 36px; }
  .ck-lt :global(.pl button) { padding: 0 clamp(6px, 2vw, 12px); min-height: 40px; font-size: 13px; }
  .ck-lt > :global(.pl:first-child) { flex: 1 1 0; min-width: 0; }
  .ck-lt > :global(.pl:last-child) { flex: 0 0 clamp(88px, 25%, 112px); }
  .ck-head.compact-head { padding: 0; min-height: 56px; flex-direction: column; align-items: stretch; justify-content: center; gap: 4px; }
  .ck-head.compact-head :global(.ck-big) { font-size: 20px; line-height: 26px; letter-spacing: -.3px; }
  .ck-head.compact-head :global(.ck-big.two) { font-size: 15px; gap: 10px; }
  .ck-head.compact-head :global(.ck-sub) { font-size: 12px; }
  .ck-head.compact-head.compare-head :global(.ck-big.two) { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .ck-head.compact-head.compare-head :global(.ck-big.two > span) { display: flex; align-items: center; flex-wrap: wrap; gap: 2px 5px; }
  .ck-head.compact-head.compare-head :global(.ck-big.two i) { margin: 0; }
  .ck-head.compact-head.compare-head :global(.ck-sub) { justify-content: space-between; }
</style>
