<script>
  // Tab Partner dengan gaya Beranda: dana aktif di tengah (ketuk = sembunyikan) plus pembagian porsi,
  // kotak 2 kolom dengan grafik mini, lalu daftar anggota rapat dengan garis mini PnL tiap orang.
  import { st, partnerCalc, partnerHist, usd as _usd, sgn as _sgn, csgn, profSol, mask, toggleHide } from "../lib/store.svelte.js";
  const usd = (n) => mask(_usd(n));
  import { fmt, cls, slug, tgl, COLORS } from "../lib/logic.js";
  import { marquee } from "../lib/marquee.js";
  import { blurNumbers } from "../lib/motion.js";
  import Roll from "./Roll.svelte";
  import Spark from "./Spark.svelte";

  const pc = $derived(partnerCalc());
  const ph = $derived(pc ? partnerHist() : {});
  const ak = $derived(pc ? pc.P.filter((x) => !x.keluar) : []);
  const tv = $derived(ak.reduce((s, x) => s + x.nilaiUsd, 0));
  const ts = $derived(ak.reduce((s, x) => s + x.nilaiSol, 0));
  const tp = $derived(ak.reduce((s, x) => s + x.pnlUsd, 0));
  const tpp = $derived(tv - tp > 0 ? (tp / (tv - tp)) * 100 : null);
  const all = $derived(pc ? [...ak.map((x) => ({ n: x.nama, v: x.nilaiSol, c: COLORS[pc.P.indexOf(x) % COLORS.length] })), { n: pc.pengelola.nama.split(" ")[0], v: pc.pengelola.nilaiSol, c: "#636366" }] : []);
  const sum = $derived(all.reduce((s, x) => s + x.v, 0) || 1);
  const line = (k) => (ph[k] || []).slice(-30).map((h) => h.pnlUsd);
  const days = (k) => (ph[k] || []).slice(-30).map((h) => tgl(h.d, { day: "numeric", month: "short" }));
  const g = $derived(pc?.pengelola);
</script>

{#if pc}
  <div class="rk-hero">
    <button type="button" class="tg" aria-label={st.hide ? "Tampilkan saldo" : "Sembunyikan saldo"} onclick={() => { toggleHide(); blurNumbers(); }}><span class="rk-big num"><Roll value={usd(tv)} /></span></button>
    <div class="rk-sub num">≈ {mask(fmt(ts, 4))} SOL · NAV {fmt(pc.nav, 4)}</div>
    <div class="rk-chips num"><span class={cls(tp)}><Roll value={mask(_sgn(tp))} /></span>{#if tpp != null && isFinite(tpp)}<span class="rk-cp {cls(tp)}">{mask((tpp >= 0 ? "+" : "") + fmt(tpp, 2) + "%")}</span>{/if}</div>
  </div>

  <div class="rk-gd" data-mo="side">
    <div class="rk-t full">
      <small>Porsi<span class="n">{all.length}</span></small>
      <div class="bar">{#each all as x, i}<i class="mo-gx" style="--b:{i / all.length};width:{(x.v / sum) * 100}%;background:{x.c}"></i>{/each}</div>
      <div class="lg num">{#each all as x}<span><i style="background:{x.c}"></i>{x.n}<b>{fmt((x.v / sum) * 100, 1)}%</b></span>{/each}</div>
    </div>
    <a class="rk-t" href="#partner-pengelola">
      <small>{g.nama.split(" ")[0]}<span class="chev" aria-hidden="true">›</span></small>
      <b class="num"><Roll value={usd(g.nilaiUsd)} /></b>
      <em class="num {cls(g.pnlUsd)}">{mask(csgn(g.pnlUsd))}</em>
      <Spark v={line("pengelola")} w={120} h={20} base={0} />
    </a>
    <div class="rk-t">
      <small>Anggota aktif<span class="n">{ak.length}</span></small>
      <b class="num"><Roll value={mask(fmt(ts, 3)) + " SOL"} /></b>
      <em class="num">{pc.P.length - ak.length ? pc.P.length - ak.length + " keluar" : "\u00a0"}</em>
      <span class="rk-avs">{#each ak.slice(0, 6) as x}<i style="color:{COLORS[pc.P.indexOf(x) % COLORS.length]}">{x.nama.slice(0, 1)}</i>{/each}</span>
    </div>
  </div>

  <div class="rk-sec"><span>Anggota<span class="n">{pc.P.length + 1}</span></span><b class="num">{usd(tv + g.nilaiUsd)}</b></div>
  <div class="rk-ls" data-mo="rows">
    {#each pc.P as p, i (p.nama)}
      <a class="rk-r" href="#partner-{slug(p.nama)}">
        <i class="ra" style="color:{COLORS[i % COLORS.length]}">{p.nama[0]}</i>
        <span class="m">
          <b>{p.nama}{#if p.keluar}<span class="rk-tag out">keluar</span>{/if}</b>
          <small class="num" use:marquee>{mask(fmt(p.nilaiSol, 4))} SOL <span class={cls(profSol(p))}>{profSol(p) >= 0 ? "+" : "−"}{mask(fmt(Math.abs(profSol(p)), 4))}</span></small>
        </span>
        <Spark v={line(p.nama)} w={52} h={22} base={0} />
        <span class="v num"><b>{usd(p.nilaiUsd)}</b><span class="rk-pill {cls(p.pnlUsd)}">{mask(csgn(p.pnlUsd))}</span></span>
      </a>
    {/each}
    <a class="rk-r" href="#partner-pengelola">
      <i class="ra" style="color:#aeaeb2">{g.nama[0]}</i>
      <span class="m">
        <b>{g.nama.split(" ")[0]}<span class="rk-tag">pengelola</span></b>
        <small class="num" use:marquee>{mask(fmt(g.nilaiSol, 4))} SOL</small>
      </span>
      <Spark v={line("pengelola")} w={52} h={22} base={0} />
      <span class="v num"><b>{usd(g.nilaiUsd)}</b><span class="rk-pill {cls(g.pnlUsd)}">{mask(csgn(g.pnlUsd))}</span></span>
    </a>
  </div>
{:else}
  <div class="rk-hero" aria-busy="true">
    <span class="rk-big num"><span class="sk" style="min-width:200px">$0,000.00</span></span>
    <div class="rk-sub num"><span class="sk" style="min-width:200px">≈ 0.0000 SOL · NAV 0.0000</span></div>
    <div class="rk-chips num"><span class="sk" style="min-width:140px">+$00.00 +0.00%</span></div>
  </div>
  <div class="rk-gd" aria-busy="true">
    <div class="rk-t full">
      <small>Porsi<span class="n sk">0</span></small>
      <div class="bar"><i class="sk-box" style="width:100%"></i></div>
      <div class="lg num">{#each [0, 1, 2, 3] as _}<span class="sk">Nama<b>00.0%</b></span>{/each}</div>
    </div>
    <div class="rk-t">
      <small><span class="sk">Pengelola</span></small>
      <b class="num"><span class="sk">$000.00</span></b>
      <em class="num"><span class="sk">+$00.00</span></em>
      <Spark v={[]} w={120} h={20} />
    </div>
    <div class="rk-t">
      <small>Anggota aktif<span class="n sk">0</span></small>
      <b class="num"><span class="sk">00.000 SOL</span></b>
      <em class="num">&nbsp;</em>
      <span class="rk-avs">{#each [0, 1, 2, 3] as _}<i class="sk-box"></i>{/each}</span>
    </div>
  </div>
  <div class="rk-sec"><span>Anggota<span class="n sk">0</span></span><b><span class="sk">$0,000.00</span></b></div>
  <div class="rk-ls">
    {#each [0, 1, 2, 3] as i (i)}
      <div class="rk-r" aria-busy="true">
        <i class="ra sk-box"></i>
        <span class="m"><b><span class="sk">Nama</span></b><small class="num"><span class="sk">0.0000 SOL +0.0000</span></small></span>
        <Spark v={[]} w={52} h={22} />
        <span class="v num"><b><span class="sk">$0,000.00</span></b><span class="rk-pill sk">+$00.00</span></span>
      </div>
    {/each}
  </div>
{/if}

<style>
  .tg { background: none; border: 0; padding: 0; color: inherit; font: inherit; cursor: pointer; }
  .bar { display: flex; height: 8px; border-radius: 99px; overflow: hidden; background: var(--pc-surface-2); margin: 8px 0; gap: 2px; }
  .bar i { display: block; height: 100%; }
  .lg { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 12px; line-height: 16px; color: var(--pc-text-2); }
  .lg span { display: inline-flex; align-items: center; white-space: nowrap; }
  .lg i { display: inline-block; width: 7px; height: 7px; border-radius: 50%; margin-right: 5px; }
  .lg b { display: inline; height: auto; margin: 0 0 0 4px; font-size: 12px; line-height: 16px; font-weight: 600; color: var(--pc-text); }
</style>
