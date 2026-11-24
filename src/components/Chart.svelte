<script>
  import { st, curName, money, usd, sgn, sSgn, pnlSol, compact, totalSol, haveAll } from "../lib/store.svelte.js";
  import { fmt } from "../lib/logic.js";

  // mode: usd | pnlT | pnlS | sol | cmp
  let { mode } = $props();
  let hi = $state(null);
  let rcw = $state(0);
  let svgEl = $state(null);

  const CU = "#409CFF", CS = "#BF5AF2";
  const RANGES = [["1d", 1], ["7d", 7], ["1m", 30], ["1y", 365], ["all time", 0]];
  let range = $state(0);
  let samples = $state([]);
  const H24 = 864e5;
  $effect(() => {
    if (!haveAll() || !st.S.price) return;
    const sol = totalSol(), price = st.S.price, key = "pc-24h-" + st.accId, now = Date.now();
    let buf = [];
    try { buf = JSON.parse(localStorage.getItem(key) || "[]"); } catch {}
    buf = buf.filter((x) => now - x.t <= H24);
    if (!buf.length || now - buf[buf.length - 1].t >= 60e3) buf.push({ t: now, sol, price });
    try { localStorage.setItem(key, JSON.stringify(buf)); } catch {}
    samples = buf;
  });
  const lab = (r) => (r.t ? new Date(r.t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : r.d.slice(5));
  const when = (r) => (r.t ? new Date(r.t).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : new Date(r.d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }));
  const rows = $derived.by(() => {
    const all = st.rows;
    if (range === 1 && all.length && samples.length >= 2) {
      const ref = all[all.length - 1];
      return samples.map((x) => { const u = x.sol * x.price; return { t: x.t, d: new Date(x.t).toISOString(), sol: x.sol, price: x.price, usd: u, pnlD: null, pnlT: ref.pnlT + u - ref.usd, fee: 0 }; });
    }
    if (!range || all.length < 3) return all;
    const cut = new Date(all[all.length - 1].d).getTime() - range * 864e5;
    const f = all.filter((r) => new Date(r.d).getTime() >= cut);
    return f.length >= 2 ? f : all.slice(-2);
  });
  const n = $derived(rows.length);
  const val = (r) => (mode === "pnlS" ? pnlSol(r) : r[mode]);

  // ----- mode nilai -----
  const series = $derived.by(() => {
    if (!n || mode === "cmp") return null;
    const W = 420, H = 190, pad = 8, base = H - pad - 18;
    const pts = rows.map(val);
    const mn = Math.min(...pts), mx = Math.max(...pts), rg = mx - mn || 1;
    const x = (i) => pad + (i * (W - 2 * pad)) / Math.max(n - 1, 1);
    const y = (v) => base - ((v - mn) / rg) * (H - 2 * pad - 34);
    const d = pts.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1)).join(" ");
    const area = d + ` L${x(n - 1)} ${base} L${x(0)} ${base} Z`;
    const col = mode === "sol" ? CS : pts[n - 1] >= pts[0] ? "#30D158" : "#FF6961";
    const lbl = (v) => (mode === "sol" ? fmt(v, 2) : mode === "pnlS" ? (v >= 0 ? "+" : "-") + fmt(Math.abs(v), 2) : compact(v, 0));
    return { W, H, pad, base, pts, x, y, d, area, col, mx, mn, lbl };
  });

  // ----- mode perbandingan (USD vs SOL, dalam %) -----
  const cmp = $derived.by(() => {
    if (!n || mode !== "cmp") return null;
    const W = 420, H = 200, pad = 8, base = H - pad - 18;
    const u0 = rows[0].usd, s0 = rows[0].sol;
    const A = rows.map((r) => (r.usd / u0 - 1) * 100), B = rows.map((r) => (r.sol / s0 - 1) * 100);
    const all = [...A, ...B, 0], mn = Math.min(...all), mx = Math.max(...all), rg = mx - mn || 1;
    const x = (i) => pad + (i * (W - 2 * pad)) / Math.max(n - 1, 1);
    const y = (v) => base - ((v - mn) / rg) * (H - 2 * pad - 42);
    const path = (a) => a.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1)).join(" ");
    return { W, H, pad, base, A, B, x, y, pa: path(A), pb: path(B) };
  });

  const pc = (v) => (v >= 0 ? "+" : "") + fmt(v, 1) + "%";

  function idxAt(ev) {
    const rc = svgEl.getBoundingClientRect();
    const W = mode === "cmp" ? cmp.W : series.W, pad = mode === "cmp" ? cmp.pad : series.pad;
    const px = ((ev.clientX - rc.left) / rc.width) * W;
    let i = Math.round((px - pad) / ((W - 2 * pad) / Math.max(n - 1, 1)));
    rcw = rc.width;
    return Math.max(0, Math.min(n - 1, i));
  }
  function show(ev) { if (n) hi = idxAt(ev); }
  function hide() { hi = null; }
  function onMove(ev) { if (ev.pointerType !== "mouse" || ev.buttons === 0) show(ev); }
  function onUp(ev) { if (ev.pointerType !== "mouse") setTimeout(hide, 2500); }

  const ttLeft = $derived.by(() => {
    if (hi == null) return 0;
    const W = mode === "cmp" ? cmp.W : series.W;
    const x = mode === "cmp" ? cmp.x(hi) : series.x(hi);
    const l = (x / W) * rcw + 10;
    const w = 150;
    return Math.max(0, l + w > rcw ? (x / W) * rcw - w - 10 : l);
  });
</script>

{#if n}
  <div class="seg rng" style="margin-bottom:8px">
    {#each RANGES as [l, d]}<button type="button" class:on={range === d} onclick={() => (range = d)}>{l}</button>{/each}
  </div>
  {#if mode === "cmp" && cmp}
    <div class="chart-wrap">
      <div class="num" style="display:flex;gap:14px;font-size:12px;color:var(--pc-text-2);margin:2px 2px 6px">
        <span><i style="display:inline-block;width:10px;height:3px;background:{CU};border-radius:2px;margin-right:5px;vertical-align:middle"></i>Total {curName()}</span>
        <span><i style="display:inline-block;width:10px;height:3px;background:{CS};border-radius:2px;margin-right:5px;vertical-align:middle"></i>Total SOL</span>
        <span style="margin-left:auto">perubahan sejak {lab(rows[0])}</span>
      </div>
      <svg role="img" aria-label="Grafik" bind:this={svgEl} viewBox="0 0 {cmp.W} {cmp.H}" style="touch-action:pan-y" onpointerdown={show} onpointermove={onMove} onpointerleave={hide} onpointerup={onUp}>
        <line x1={cmp.pad} x2={cmp.W - cmp.pad} y1={cmp.y(0)} y2={cmp.y(0)} stroke="#2a3446" stroke-dasharray="4 4" />
        <path d={cmp.pa} fill="none" stroke={CU} stroke-width="2.2" stroke-linejoin="round" />
        <path d={cmp.pb} fill="none" stroke={CS} stroke-width="2.2" stroke-linejoin="round" />
        <line x1={hi == null ? 0 : cmp.x(hi)} x2={hi == null ? 0 : cmp.x(hi)} y1="6" y2={cmp.base} stroke="#8493a8" stroke-dasharray="3 3" opacity={hi == null ? 0 : 1} />
        <circle r="4.5" fill={CU} stroke="#000" stroke-width="2" cx={cmp.x(hi ?? n - 1)} cy={cmp.y(cmp.A[hi ?? n - 1])} />
        <circle r="4.5" fill={CS} stroke="#000" stroke-width="2" cx={cmp.x(hi ?? n - 1)} cy={cmp.y(cmp.B[hi ?? n - 1])} />
        <text x={cmp.pad} y={cmp.H - 3} fill="#8493a8" font-size="10">{lab(rows[0])}</text>
        <text x={cmp.W - cmp.pad} y={cmp.H - 3} fill="#8493a8" font-size="10" text-anchor="end">{lab(rows[n - 1])}</text>
        <text x={cmp.pad} y={cmp.y(0) - 4} fill="#8493a8" font-size="9.5">0%</text>
      </svg>
      <div class="chart-tt" class:on={hi != null} style="left:{ttLeft}px">
        {#if hi != null}
          {@const r = rows[hi]}
          <div style="color:var(--pc-text-2)">{when(r)}{r.auto ? " ⚡" : ""}</div>
          <div class="num" style="margin-top:4px"><span style="color:{CU}">●</span> {curName()} <b>{usd(r.usd)}</b> <span class={cmp.A[hi] >= 0 ? "up" : "dn"}>{pc(cmp.A[hi])}</span></div>
          <div class="num" style="margin-top:2px"><span style="color:{CS}">●</span> SOL <b>{fmt(r.sol, 3)}</b> <span class={cmp.B[hi] >= 0 ? "up" : "dn"}>{pc(cmp.B[hi])}</span></div>
          <div class="num" style="color:var(--pc-text-2);margin-top:4px">Harga SOL {money(r.price)}<br>Selisih USD vs SOL {fmt(cmp.A[hi] - cmp.B[hi], 1)} poin</div>
        {/if}
      </div>
    </div>
    <div class="num" style="font-size:12px;margin-top:8px;color:var(--pc-text-2)">Sekarang: {curName()} <b class={cmp.A[n - 1] >= 0 ? "up" : "dn"}>{pc(cmp.A[n - 1])}</b> &nbsp; SOL <b class={cmp.B[n - 1] >= 0 ? "up" : "dn"}>{pc(cmp.B[n - 1])}</b></div>
  {:else if series}
    <div class="chart-wrap">
      <svg role="img" aria-label="Grafik" bind:this={svgEl} viewBox="0 0 {series.W} {series.H}" style="touch-action:pan-y" onpointerdown={show} onpointermove={onMove} onpointerleave={hide} onpointerup={onUp}>
        <defs>
          <linearGradient id="chart-grad" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stop-color={series.col} stop-opacity=".35" />
            <stop offset="1" stop-color={series.col} stop-opacity="0" />
          </linearGradient>
        </defs>
        <path d={series.area} fill="url(#chart-grad)" />
        <path d={series.d} fill="none" stroke={series.col} stroke-width="2.2" stroke-linejoin="round" />
        <line x1={hi == null ? 0 : series.x(hi)} x2={hi == null ? 0 : series.x(hi)} y1="14" y2={series.base} stroke="#8493a8" stroke-dasharray="3 3" opacity={hi == null ? 0 : 1} />
        <circle r="5" fill={series.col} stroke="#000" stroke-width="2" cx={series.x(hi ?? n - 1)} cy={series.y(series.pts[hi ?? n - 1])} />
        <text x={series.pad} y={series.H - 3} fill="#8493a8" font-size="10">{lab(rows[0])}</text>
        <text x={series.W - series.pad} y={series.H - 3} fill="#8493a8" font-size="10" text-anchor="end">{lab(rows[n - 1])}</text>
        <text x={series.W - series.pad} y="10" fill="#8493a8" font-size="10" text-anchor="end">maks {series.lbl(series.mx)}  min {series.lbl(series.mn)}</text>
      </svg>
      <div class="chart-tt" class:on={hi != null} style="top:14px;left:{ttLeft}px">
        {#if hi != null}
          {@const r = rows[hi]}
          <div style="color:var(--pc-text-2)">{when(r)}{r.auto ? " ⚡" : ""}</div>
          <div class="num" style="font-weight:700;margin:3px 0">{mode === "sol" ? fmt(r.sol, 4) + " SOL" : mode === "pnlS" ? sSgn(pnlSol(r)) : usd(r[mode])}</div>
          <div class="num" style="color:var(--pc-text-2)">Saldo {fmt(r.sol, 3)} SOL<br>Harga {money(r.price)}<br>Nilai {usd(r.usd)}</div>
          <div class="num {r.pnlD >= 0 ? 'up' : 'dn'}" style="margin-top:3px">Harian {r.pnlD == null ? "--" : sgn(r.pnlD)}<br>Total {sgn(r.pnlT)}<br>PnL SOL {sSgn(pnlSol(r))}</div>
        {/if}
      </div>
    </div>
  {/if}
{/if}
