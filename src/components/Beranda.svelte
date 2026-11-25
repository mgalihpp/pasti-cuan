<script>
  import { st, haveAll, totalSol, dlSol, vrows, money, curOk, curName, csgn, sgn, usd, partnerCalc, wallets, acc, compact, mask, toggleHide } from "../lib/store.svelte.js";
  import Roll from "./Roll.svelte";
  import { fmt, cls, tgl } from "../lib/logic.js";
  import { IC_SOL, IC_USDC } from "../lib/icons.js";
  import Chart from "./Chart.svelte";

  let ck = $state("usd");
  const p = $derived(st.S.price);
  const have = $derived(haveAll());
  const tot = $derived(totalSol());
</script>

{#if st.last}
  {@const V = vrows()}
  {@const L = V[V.length - 1]}
  {@const base = L.usd - L.pnlT}
  {@const pct = base ? (L.pnlT / base) * 100 : 0}
  {@const lf = wallets().reduce((t, w) => { const l = st.S.life[w.a]; return l ? { sol: t.sol + l.sol, usd: t.usd + l.usd, n: t.n + l.n } : t; }, { sol: 0, usd: 0, n: 0 })}
  {@const pls = wallets().flatMap((w) => st.S.dl[w.a]?.pools || [])}
  {@const pc = partnerCalc()}

  <div class="hero">
    <div class="lbl" style="display:flex;align-items:center;gap:8px">Total saldo
      <button type="button" class="eye" aria-label={st.hide ? "Tampilkan saldo" : "Sembunyikan saldo"} onclick={toggleHide}>
        {#if st.hide}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
        {:else}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
        {/if}
      </button>
    </div>
    <div class="big num"><Roll value={st.hide ? "•••• SOL" : have ? fmt(tot, 4) + " SOL" : "-- SOL"} /></div>
    <div class="sub num"><Roll value={st.hide ? "≈ ••••" : have && p ? "≈ " + money(tot * p) : "≈ " + (curOk() ? "Rp --" : "$--")} /></div>
    <span class="chg {cls(L.pnlT)}">PnL total {mask(sgn(L.pnlT))} ({pct >= 0 ? "+" : ""}{fmt(pct, 1)}%)</span>
  </div>

  <div class="grid">
    <div class="c"><div class="l">{@html IC_SOL}Harga SOL</div><div class="v num"><Roll value={p ? compact(p) : "--"} /></div></div>
    <div class="c"><div class="l">PnL hari ini</div><div class="v num {cls(L.pnlD || 0)}"><Roll value={L.pnlD == null ? "--" : mask(csgn(L.pnlD))} /></div><div class="num" style="font-size:12px;color:var(--pc-text-2);margin-top:4px"><Roll value={L.dep ? "termasuk " + (L.dep < 0 ? "tarik " : "setor ") + mask(usd(Math.abs(L.dep))) : L.live ? "" : "laporan " + L.d.slice(5)} /></div></div>
    <div class="c"><div class="l">PnL total</div><div class="v num {cls(L.pnlT)}"><Roll value={mask(csgn(L.pnlT))} /></div><div class="num" style="font-size:12px;color:var(--pc-text-2);margin-top:4px">sejak {tgl(st.rows[0].d, { day: "numeric", month: "short" })}</div></div>
    <div class="c"><div class="l">Posisi DLMM</div><div class="v num"><Roll value={have ? mask(fmt(dlSol(), 3)) : "--"} /></div></div>
  </div>

  <h2>Grafik</h2>
  <div class="grp"><div class="pad">
    <div class="seg">
      <button type="button" class:on={ck === "usd"} onclick={() => (ck = "usd")}>{#if !curOk()}{@html IC_USDC}{/if}{curName()}</button>
      <button type="button" class:on={ck === "pnlT"} onclick={() => (ck = "pnlT")}>PnL {curOk() ? "Rp" : "$"}</button>
      <button type="button" class:on={ck === "pnlS"} onclick={() => (ck = "pnlS")}>PnL SOL</button>
      <button type="button" class:on={ck === "sol"} onclick={() => (ck = "sol")}>{@html IC_SOL}SOL</button>
      <button type="button" class:on={ck === "cmp"} onclick={() => (ck = "cmp")}>USD/SOL</button>
    </div>
    <Chart mode={ck} />
  </div></div>

  <h2>Posisi aktif</h2>
  <div class="grp">
    {#if pls.length}
      {#each pls as q}
        <div class="row">
          <div style="min-width:0">
            <div class="a">{q.x}/{q.y}<span class="tag">bin {q.bin}</span>{#if q.out}<span class="tag out">di luar range</span>{/if}</div>
            <div class="b num">fee belum klaim {mask(fmt(q.fee, 4))} SOL</div>
          </div>
          <div class="r"><div class="num">{mask(fmt(q.sol, 4))} SOL</div><div class="num {cls(q.pnl)}">{mask((q.pnl >= 0 ? "+" : "-") + fmt(Math.abs(q.pnl), 4))}</div></div>
        </div>
      {/each}
    {:else}
      <div class="kv"><span>{have ? "Tidak ada posisi terbuka" : "Memuat..."}</span></div>
    {/if}
    {#if !acc().partner && lf.n}
      <div class="kv"><span>PnL realized Meteora</span><span class="num {cls(lf.sol)}">{mask((lf.sol >= 0 ? "+" : "-") + fmt(Math.abs(lf.sol), 2))} SOL</span></div>
    {/if}
  </div>

  <h2>Wallet</h2>
  <div class="grp">
    {#each wallets() as w}
      {@const d = st.S.dl[w.a]}
      <div class="kv blk">
        <div style="display:flex;justify-content:space-between"><span style="color:var(--pc-text)">{w.n}</span><span class="num"><Roll value={st.S.bal[w.a] != null ? mask(fmt(st.S.bal[w.a], 4)) + " SOL" : "--"} /></span></div>
        <div class="mut num" style="font-size:12px;margin-top:4px">{w.a.slice(0, 6)}…{w.a.slice(-6)} · {d ? "posisi " + mask(fmt(d.pos, 4)) + " + fee " + mask(fmt(d.fee, 4)) : "posisi --"}{st.S.ws[w.a] ? " · wSOL HawkFi " + mask(fmt(st.S.ws[w.a], 4)) : ""}{st.S.usdc[w.a] ? " · USDC " + mask(fmt(st.S.usdc[w.a], 2)) : ""}</div>
      </div>
    {/each}
    <div class="kv"><span>Total</span><b class="num"><Roll value={have ? mask(fmt(tot, 4)) + " SOL" : "--"} /></b></div>
  </div>

  {#if acc().partner}
    <h2>Partner</h2>
    <div class="grp">
      <a class="row" href="#partner">
        <div>
          <div class="a">{pc ? pc.P.filter((x) => !x.keluar).length : 0} partner aktif</div>
        </div>
        <div class="r" style="display:flex;align-items:center">
          <div class="num" style="font-size:17px;font-weight:500"><Roll value={mask(usd(pc ? pc.P.filter((x) => !x.keluar).reduce((s, x) => s + x.nilaiUsd, 0) : 0))} /></div>
          <span class="chev">›</span>
        </div>
      </a>
    </div>
  {/if}
{/if}
