<script>
  import { st, haveAll, totalSol, dlSol, vrows, money, curOk, curName, csgn, sgn, usd, partnerCalc, wallets, acc, compact, mask, toggleHide } from "../lib/store.svelte.js";
  import Roll from "./Roll.svelte";
  import { fmt, cls, tgl } from "../lib/logic.js";
  import { IC_SOL } from "../lib/icons.js";
  import Chart from "./Chart.svelte";
  import PosCard from "./PosCard.svelte";
  import PosSummary from "./PosSummary.svelte";
  import PoolDrawer from "./PoolDrawer.svelte";

  const p = $derived(st.S.price);
  const have = $derived(haveAll());
  const tot = $derived(totalSol());
  const ld = $derived(!st.last); // riwayat belum termuat
  const lv = $derived(!st.hide && !have); // data live belum lengkap
  const V = $derived(vrows());
  const EMPTY = { usd: 0, pnlT: 0, pnlD: null, dep: 0, d: "0000-00-00" };
  const L = $derived(V[V.length - 1] ?? EMPTY);
  const pct = $derived(L.usd - L.pnlT ? (L.pnlT / (L.usd - L.pnlT)) * 100 : 0);
  const lf = $derived(wallets().reduce((t, w) => { const l = st.S.life[w.a]; return l ? { sol: t.sol + l.sol, usd: t.usd + l.usd, n: t.n + l.n } : t; }, { sol: 0, usd: 0, n: 0 }));
  const pls = $derived(wallets().flatMap((w) => st.S.dl[w.a]?.pools || []));
  const pc = $derived(partnerCalc());
  // Jumlah posisi terakhir diingat per akun, supaya jumlah kartu bayangan sama dengan yang nanti tampil.
  const nKey = $derived("lh_npos_" + st.accId);
  const nSk = $derived.by(() => { try { const v = localStorage.getItem(nKey); return v == null ? 1 : Math.min(10, +v || 0); } catch (_) { return 1; } });
  $effect(() => { if (have) try { localStorage.setItem(nKey, String(pls.length)); } catch (_) {} });
  const SKQ = { sk: true, sol: 0, pnl: 0, fee: 0 };
</script>

<div class="hero" aria-busy={ld || lv}>
  <div class="lbl" style="display:flex;align-items:center;gap:8px">Total saldo
    <button type="button" class="eye" aria-label={st.hide ? "Tampilkan saldo" : "Sembunyikan saldo"} onclick={toggleHide}>
      {#if st.hide}
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
      {:else}
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
      {/if}
    </button>
  </div>
  <div class="big num"><span class:sk={lv} style:min-width={lv ? "190px" : null}><Roll value={st.hide ? "•••• SOL" : have ? fmt(tot, 4) + " SOL" : "-- SOL"} /></span></div>
  <div class="sub num"><span class:sk={lv || (!st.hide && !p)} style:min-width={lv || (!st.hide && !p) ? "120px" : null}><Roll value={st.hide ? "≈ ••••" : have && p ? "≈ " + money(tot * p) : "≈ " + (curOk() ? "Rp --" : "$--")} /></span></div>
  {#if ld}
    <span class="chg sk" style="min-width:220px">PnL total +$000.00 (+00.0%)</span>
  {:else}
    <span class="chg {cls(L.pnlT)}">PnL total {mask(sgn(L.pnlT))} ({pct >= 0 ? "+" : ""}{fmt(pct, 1)}%)</span>
  {/if}
</div>

<div class="grid">
  <a class="c" href="#grafik-sol" aria-label="Grafik harga SOL"><div class="l">{@html IC_SOL}Harga SOL<span class="chev" aria-hidden="true">›</span></div><div class="v num"><span class:sk={!p} style:min-width={!p ? "78px" : null}><Roll value={p ? compact(p) : "--"} /></span></div></a>
  <div class="c"><div class="l">PnL hari ini</div><div class="v num {ld ? '' : cls(L.pnlD || 0)}"><span class:sk={ld} style:min-width={ld ? "88px" : null}><Roll value={ld ? "+$00.00" : L.pnlD == null ? "--" : mask(csgn(L.pnlD))} /></span></div><div class="num sub2" style="font-size:12px;color:var(--pc-text-2);margin-top:4px"><span class:sk={ld} style:min-width={ld ? "96px" : null}><Roll value={ld ? "laporan 00-00" : L.dep ? "termasuk " + (L.dep < 0 ? "tarik " : "setor ") + mask(usd(Math.abs(L.dep))) : L.live ? "" : "laporan " + L.d.slice(5)} /></span></div></div>
  <div class="c"><div class="l">PnL total</div><div class="v num {ld ? '' : cls(L.pnlT)}"><span class:sk={ld} style:min-width={ld ? "88px" : null}><Roll value={ld ? "+$00.00" : mask(csgn(L.pnlT))} /></span></div><div class="num sub2" style="font-size:12px;color:var(--pc-text-2);margin-top:4px"><span class:sk={ld} style:min-width={ld ? "80px" : null}>{ld ? "sejak 00 Mmm" : "sejak " + tgl(st.rows[0].d, { day: "numeric", month: "short" })}</span></div></div>
  <div class="c"><div class="l">Posisi DLMM</div><div class="v num"><span class:sk={lv || !have} style:min-width={lv || !have ? "70px" : null}><Roll value={have ? mask(fmt(dlSol(), 3)) : "--"} /></span></div></div>
</div>

{#if !acc().partner}
  <h2>Pool</h2>
  <PoolDrawer />
{/if}

<h2>Grafik</h2>
<div class="grp"><div class="pad ck">
  <Chart />
</div></div>

<h2>Posisi aktif{#if pls.length}<span class="h2n">{pls.length}</span>{:else if !have && nSk}<span class="h2n sk">{nSk}</span>{/if}</h2>
{#if pls.length}
  {#each pls as q (q.w + q.addr)}
    <PosCard {q} />
  {/each}
{:else if !have && nSk}
  {#each { length: nSk } as _}
    <PosCard q={SKQ} />
  {/each}
{:else}
  <div class="grp"><div class="kv"><span class:sk={!have}>Tidak ada posisi terbuka</span></div></div>
{/if}
{#if !acc().partner && (lf.n || !have)}
  <div class="grp" style="margin-top:12px">
    {#if lf.n}
      <div class="kv"><span>PnL realized Meteora</span><span class="num {cls(lf.sol)}">{mask((lf.sol >= 0 ? "+" : "-") + fmt(Math.abs(lf.sol), 2))} SOL</span></div>
    {:else}
      <div class="kv"><span>PnL realized Meteora</span><span class="num sk" style="min-width:90px">+0.00 SOL</span></div>
    {/if}
  </div>
{/if}

<PosSummary />

<h2>Wallet</h2>
<div class="grp">
  {#each wallets() as w}
    {@const d = st.S.dl[w.a]}
    {@const wl = st.S.bal[w.a] == null}
    <div class="kv blk">
      <div style="display:flex;justify-content:space-between"><span style="color:var(--pc-text)">{w.n}</span><span class="num"><span class:sk={wl && !st.hide} style:min-width={wl && !st.hide ? "96px" : null}><Roll value={!wl ? mask(fmt(st.S.bal[w.a], 4)) + " SOL" : "--"} /></span></span></div>
      <div class="mut num" style="font-size:12px;margin-top:4px">{w.a.slice(0, 6)}…{w.a.slice(-6)} · {#if d}posisi {mask(fmt(d.pos, 4))} + fee {mask(fmt(d.fee, 4))}{" + rent "}{#if d.rent != null}{mask(fmt(d.rent, 4))}{:else}<span class="sk">0.0000</span>{/if}{:else}<span class="sk">posisi 0.0000 + fee 0.0000 + rent 0.0000</span>{/if}{st.S.ws[w.a] ? " · wSOL HawkFi " + mask(fmt(st.S.ws[w.a], 4)) : ""}{st.S.usdc[w.a] ? " · USDC " + mask(fmt(st.S.usdc[w.a], 2)) : ""}</div>
    </div>
  {/each}
  <div class="kv"><span>Total</span><b class="num"><span class:sk={lv} style:min-width={lv ? "96px" : null}><Roll value={have ? mask(fmt(tot, 4)) + " SOL" : "--"} /></span></b></div>
</div>

{#if acc().partner}
  <h2>Partner</h2>
  <div class="grp">
    <a class="row" href="#partner">
      <div>
        <div class="a">{#if pc}{pc.P.filter((x) => !x.keluar).length} partner aktif{:else}<span class="sk">0 partner aktif</span>{/if}</div>
      </div>
      <div class="r" style="display:flex;align-items:center">
        <div class="num" style="font-size:17px;font-weight:500"><span class:sk={!pc} style:min-width={!pc ? "84px" : null}><Roll value={pc ? mask(usd(pc.P.filter((x) => !x.keluar).reduce((s, x) => s + x.nilaiUsd, 0))) : "$0,000.00"} /></span></div>
        <span class="chev">›</span>
      </div>
    </a>
  </div>
{/if}
