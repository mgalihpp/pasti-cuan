<script>
  // Beranda ringkas: saldo di tengah (ketuk = sembunyikan), PnL hari ini sebagai chip, lalu grid kotak
  // 2 kolom dengan grafik mini dan grafik lengkap di bawahnya.
  import { onMount } from "svelte";
  import { st, haveAll, totalSol, dlSol, vrows, money, curOk, csgn, mask, toggleHide, wallets, acc, usd, partnerCalc, closedDays, closedPending, closedSpan, closedRangeName, getOhlcv } from "../lib/store.svelte.js";
  import { fmt, cls, SOL_POOL } from "../lib/logic.js";
  import { positionBins } from "../lib/positionBins.js";
  import { IC_SOL } from "../lib/icons.js";
  import { blurNumbers, late } from "../lib/motion.js";
  import Roll from "./Roll.svelte";
  import Chart from "./Chart.svelte";
  import Spark from "./Spark.svelte";

  const p = $derived(st.S.price);
  const have = $derived(haveAll());
  const tot = $derived(totalSol());
  const ld = $derived(!st.last);
  const lv = $derived(!st.hide && !have);
  const V = $derived(vrows());
  const L = $derived(V[V.length - 1] ?? { usd: 0, pnlT: 0, pnlD: null, dep: 0, d: "0000-00-00" });
  // Sumber dan titik live mengikuti grafik SOL pada rentang 1H.
  let solCandles = $state([]);
  onMount(() => {
    let active = true;
    async function loadSolDay() {
      try {
        const rows = await getOhlcv(SOL_POOL, "30m", 1);
        if (active) solCandles = rows;
      } catch (_) {}
    }
    loadSolDay();
    const timer = setInterval(() => { if (!document.hidden) loadSolDay(); }, 60000);
    return () => { active = false; clearInterval(timer); };
  });
  const solPoints = $derived.by(() => {
    const points = solCandles.map((r) => ({ t: r.t, v: r.c }));
    if (p > 0 && solCandles.length && Date.now() - solCandles[solCandles.length - 1].t > 30000) points.push({ t: Date.now(), v: p });
    return points;
  });
  const solDay = $derived(solPoints.map((r) => r.v));
  const timeLabel = (t) => new Date(t).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const dayLabel = (d) => new Date(d + "T12:00:00+07:00").toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric" });
  const pct = $derived(L.usd - L.pnlT ? (L.pnlT / (L.usd - L.pnlT)) * 100 : 0);
  const pctD = $derived(L.pnlD != null && L.usd - L.pnlD ? (L.pnlD / (L.usd - L.pnlD)) * 100 : null);
  const pls = $derived(wallets().flatMap((w) => st.S.dl[w.a]?.pools || []));
  const pnlPos = $derived(pls.reduce((t, q) => t + (q.pnl || 0), 0));
  const q0 = $derived(pls[0]);
  const pc = $derived(partnerCalc());
  const lf = $derived(wallets().reduce((t, w) => { const l = st.S.life[w.a]; return l ? { sol: t.sol + l.sol, usd: t.usd + l.usd, n: t.n + l.n } : t; }, { sol: 0, usd: 0, n: 0 }));
  const aktif = $derived(pc ? pc.P.filter((x) => !x.keluar) : []);

  // Batang mini riwayat posisi.
  const ready = $derived(!closedPending());
  const sp = $derived(closedSpan());
  const add = (s, k) => new Date(Date.parse(s) + k * 864e5).toISOString().slice(0, 10);
  const bars = $derived.by(() => {
    const by = new Map(closedDays().map((g) => [g.d, g])), size = sp.n > 31 ? 7 : 1, cnt = Math.ceil(sp.n / size);
    return Array.from({ length: cnt }, (_, i) => {
      const end = add(sp.b, -(cnt - 1 - i) * size), b = { d: end, sol: 0, n: 0 };
      for (let k = 0; k < size; k++) { const g = by.get(add(end, -k)); if (g) { b.sol += g.sol; b.n += g.rows.length; } }
      return b;
    });
  });
  const rsol = $derived(bars.reduce((t, x) => t + x.sol, 0));
  const rn = $derived(bars.reduce((t, x) => t + x.n, 0));
  const vmax = $derived(Math.max(1e-9, ...bars.map((x) => Math.abs(x.sol))));

  const mb = $derived(positionBins(q0));
</script>

<div class="bf">
  <div class="hx" aria-busy={ld || lv}>
    <button type="button" class="tg" aria-label={st.hide ? "Tampilkan saldo" : "Sembunyikan saldo"} onclick={() => { toggleHide(); blurNumbers(); }}>
      <span class="big num"><span class:sk={lv} style:min-width={lv ? "240px" : null}><Roll value={st.hide ? "•••• SOL" : have ? fmt(tot, 4) + " SOL" : "-- SOL"} /></span></span>
    </button>
    <div class="sub num"><span class:sk={lv || (!st.hide && !p)} style:min-width={lv || (!st.hide && !p) ? "110px" : null}><Roll value={st.hide ? "≈ ••••" : have && p ? "≈ " + money(tot * p) : "≈ " + (curOk() ? "Rp --" : "$--")} /></span></div>
    <div class="chips num">
      {#if ld}<span class="sk" style="min-width:140px">+$00.00 +0.0%</span>
      {:else if L.pnlD != null}<span class={cls(L.pnlD)}><Roll value={mask(csgn(L.pnlD))} /></span>{#if pctD != null && isFinite(pctD)}<span class="cp {cls(L.pnlD)}">{mask((pctD >= 0 ? "+" : "") + fmt(pctD, 2) + "%")}</span>{/if}{/if}
    </div>
  </div>


  <div class="gd" data-mo="flip">
    <div class="t sol-card">
      <small><a class="sol-link" href="#grafik-sol">{@html IC_SOL}Harga SOL<span class="chev" aria-hidden="true">›</span></a></small>
      <b class="num"><span class:sk={!p}><Roll value={p ? money(p) : "--"} /></span></b>
      <Spark v={solDay} w={120} h={30} base={solDay[0]} labels={solPoints.map((r) => timeLabel(r.t))} format={money} label="Harga SOL 24 jam" />
    </div>
    <div class="t">
      <small>PnL total</small>
      <b class="num {ld ? '' : cls(L.pnlT)}"><span class:sk={ld}><Roll value={ld ? "+$00.00" : mask(csgn(L.pnlT))} /></span></b>
      <em class="num {ld ? '' : cls(L.pnlT)}">{ld ? "" : (pct >= 0 ? "+" : "") + fmt(pct, 1) + "%"}</em>
      <Spark v={V.map((r) => r.pnlT)} w={120} h={20} base={0} labels={V.map((r) => dayLabel(r.d))} format={csgn} label="PnL total sepanjang riwayat" />
    </div>
    <a class="t" href={q0 ? "#grafik-" + q0.addr : null}>
      <small>Posisi aktif{#if pls.length}<span class="n">{pls.length}</span>{/if}{#if q0}<span class="chev" aria-hidden="true">›</span>{/if}</small>
      <b class="num"><span class:sk={!have}>{@html IC_SOL}<Roll value={have ? mask(fmt(dlSol(), 3)) : "--"} /></span></b>
      <em class="num">{#if q0}<span class="st" class:off={q0.out}></span>{q0.x}/{q0.y}{#if q0.pro}&nbsp;· DLMM Pro{/if}&nbsp;<span class={cls(pnlPos)}>{mask((pnlPos >= 0 ? "+" : "−") + fmt(Math.abs(pnlPos), 3))}</span>{:else if have}0{/if}</em>
      {#if mb}<span class="bn" style:--n={mb.cols.length} aria-hidden="true">
        {#each mb.cols as c, i}<i class="{c.kind} mo-gy" style:--b={i / mb.cols.length} style:--ys={c.ys + "%"} style:height={mb.height(c) + "%"}></i>{/each}
        {#if mb.active != null}<b class="bin-active" class:off={mb.out} style:left={mb.active + "%"}></b>{/if}
      </span>{/if}
    </a>
    <a class="t" href="#beranda-posisi">
      <small>Riwayat posisi<span class="chev" aria-hidden="true">›</span></small>
      <b class="num {rn ? cls(rsol) : ''}"><span class:sk={!ready}><Roll value={(rn ? mask((rsol >= 0 ? "+" : "−") + fmt(Math.abs(rsol), 3)) : "0") + " SOL"} /></span></b>
      <em>{closedRangeName()}{#if rn}&nbsp;· {rn} posisi{/if}</em>
      <span class="mbr" style:--n={bars.length}>{#each bars as x, i (x.d)}<i class={ready && x.n ? (x.sol >= 0 ? "up" : "dn") : "nil"} class:mo-gy={ready} style:--b={i / bars.length} style:height={ready && x.n ? Math.max(14, (Math.abs(x.sol) / vmax) * 100) + "%" : null}></i>{/each}</span>
    </a>
    <div class="t">
      <small>Wallet<span class="n">{wallets().length}</span></small>
      {#each wallets() as w}
        {@const d = st.S.dl[w.a]}
        <span class="wl num"><span>{w.n}</span><b><Roll value={st.S.bal[w.a] != null ? mask(fmt(st.S.bal[w.a], 4)) : "--"} /></b></span>
        <span class="wd num">{d ? "posisi " + mask(fmt(d.pos, 3)) + " + fee " + mask(fmt(d.fee, 4)) + " + rent " + (d.rent != null ? mask(fmt(d.rent, 4)) : "0") : ""}</span>
      {/each}
    </div>
    {#if acc().partner}
      <a class="t" href="#partner">
        <small>Partner<span class="chev" aria-hidden="true">›</span></small>
        <b class="num"><span class:sk={!pc}><Roll value={pc ? mask(usd(aktif.reduce((s, x) => s + x.nilaiUsd, 0))) : "$000.00"} /></span></b>
        <em>{pc ? aktif.length + " aktif" : ""}</em>
        <span class="avs">{#each aktif.slice(0, 5) as x}<i>{x.nama.slice(0, 1)}</i>{/each}</span>
      </a>
        {:else}
      <div class="t">
        <small>PnL realized Meteora</small>
        <b class="num {lf.n ? cls(lf.sol) : ''}"><span class:sk={!have && !lf.n}><Roll value={(lf.n ? mask((lf.sol >= 0 ? "+" : "−") + fmt(Math.abs(lf.sol), 2)) : "0.00") + " SOL"} /></span></b>
        <em class="num {lf.n ? cls(lf.usd) : ''}">{lf.n ? mask(csgn(lf.usd)) + "\u00a0· " + lf.n + " posisi" : ""}</em>
      </div>
    {/if}
    <div class="t ch pad ck" style="--k:0" use:late><Chart lite h={160} /></div>
  </div>
</div>

<style>
  .hx { display: flex; flex-direction: column; align-items: center; padding: 6px 16px 14px; text-align: center; }
  .tg { background: none; border: 0; padding: 0; color: inherit; font: inherit; cursor: pointer; }
  .big { display: block; font-size: 40px; line-height: 46px; font-weight: 700; letter-spacing: -1px; }
  .sub { font-size: 15px; color: var(--pc-text-2); margin-top: 2px; }
  .chips { display: flex; gap: 6px; min-height: 22px; margin-top: 8px; font-size: 15px; font-weight: 600; }
  .cp { padding: 1px 7px; border-radius: 6px; }
  .cp.up { background: rgba(48, 209, 88, .16); }
  .cp.dn { background: rgba(255, 105, 97, .16); }
  .gd { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; margin: 0 16px; }
  .t { display: flex; flex-direction: column; gap: 2px; min-width: 0; padding: 12px; border-radius: 16px; background: var(--pc-surface-1); color: inherit; transition: background .15s, scale .18s var(--mo-out); }
  a.t:active { background: var(--pc-surface-2); }
  .t small { display: flex; align-items: center; font-size: 12px; color: var(--pc-text-2); white-space: nowrap; }
  .t small :global(svg.ic) { width: 12px; height: 12px; margin-right: 4px; }
  .sol-card { position: relative; }
  .sol-link { display: flex; align-items: center; width: 100%; }
  .sol-link::after { content: ""; position: absolute; inset: 0; border-radius: 16px; }
  .t > :global(.inspect) { z-index: 2; }
  .t small .chev { margin-left: auto; font-size: 15px; line-height: 12px; }
  .t small .n { margin-left: 5px; padding: 0 6px; border-radius: 99px; background: var(--pc-surface-2); font-size: 11px; line-height: 16px; }
  .t b { font-size: 19px; line-height: 24px; height: 24px; font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }
  .t b :global(svg.ic) { width: 13px; height: 13px; margin-right: 4px; vertical-align: 0; }
  .t em { font-style: normal; font-size: 12px; line-height: 16px; min-height: 16px; color: var(--pc-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: flex; align-items: center; }
  .t > :global(.spk) { margin-top: auto; padding-top: 6px; width: 100%; height: auto; }
  .st { width: 7px; height: 7px; border-radius: 50%; background: var(--pc-success); margin-right: 5px; flex: none; animation: p 2s infinite; }
  .st.off { background: var(--pc-warning); animation: none; }
  .bn { position: relative; margin-top: auto; display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); grid-template-rows: 100%; align-items: end; gap: 2px; height: 24px; }
  .bn i { border-radius: 2px 2px 0 0; background: rgba(255, 255, 255, .04); }
  .bn i.base { background: #6A4FE8; }
  .bn i.quote { background: #46A9D6; }
  .bn i.mix { background: linear-gradient(180deg, #46A9D6 0 var(--ys), #6A4FE8 var(--ys) 100%); }
  .bn i.nil { background: var(--pc-surface-3); }
  .bin-active { position: absolute; top: -2px; bottom: 0; width: 1px; background: white; transform-origin: 50% 100%; animation: mo-gy .4s var(--mo-out) .5s backwards; }
  .bin-active.off { background: var(--pc-warning); }
  .mbr { margin-top: auto; padding-top: 8px; height: 30px; display: grid; grid-template-columns: repeat(var(--n), 1fr); gap: 3px; align-items: end; box-sizing: content-box; }
  .mbr i { display: block; border-radius: 2px; }
  .mbr i.up { background: var(--pc-success); }
  .mbr i.dn { background: var(--pc-destructive); }
  .mbr i.nil { height: 3px; background: var(--pc-surface-3); }
  .wl { display: flex; justify-content: space-between; gap: 6px; font-size: 13px; margin-top: 4px; }
  .wl span { color: var(--pc-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .wl b { font-size: 13px; line-height: 18px; height: auto; font-weight: 600; margin: 0; }
  .wd { font-size: 10.5px; line-height: 14px; min-height: 14px; color: var(--pc-text-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .avs { margin-top: auto; padding-top: 8px; display: flex; min-height: 32px; box-sizing: border-box; }
  .avs i { width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; font: 700 11px/1 var(--pc-font); font-style: normal; background: var(--pc-surface-3); box-shadow: 0 0 0 2px var(--pc-surface-1); }
  .avs i + i { margin-left: -6px; }
  .ch { grid-column: 1 / -1; padding: 10px 12px; gap: 8px; }
</style>
