<script>
  import { partnerCalc, usd as _usd, sgn as _sgn, profSol, mask } from "../lib/store.svelte.js";
  const usd = (n) => mask(_usd(n));
  const sgn = (n) => mask(_sgn(n));
  import { fmt, cls, slug, COLORS } from "../lib/logic.js";
  import { marquee } from "../lib/marquee.js";

  // Hero total saldo partner memakai desain LAMA (lihat .pt-hero di app.css); bagian lain mengikuti desain baru.
  const pc = $derived(partnerCalc());
  const ak = $derived(pc ? pc.P.filter((x) => !x.keluar) : []);
  const tv = $derived(ak.reduce((s, x) => s + x.nilaiUsd, 0));
  const ts = $derived(ak.reduce((s, x) => s + x.nilaiSol, 0));
  const all = $derived(pc ? [...ak.map((x) => ({ n: x.nama, v: x.nilaiSol, c: COLORS[pc.P.indexOf(x) % COLORS.length] })), { n: pc.pengelola.nama.split(" ")[0], v: pc.pengelola.nilaiSol, c: "#636366" }] : []);
  const sum = $derived(all.reduce((s, x) => s + x.v, 0) || 1);
</script>

{#if pc}
  <div class="pt-hero" id="ptHero">
    <div class="lbl">Dana partner aktif</div>
    <div class="big num">{usd(tv)}</div>
    <div class="sub num">{mask(fmt(ts, 4))} SOL · NAV {fmt(pc.nav, 4)}</div>
    <div class="bar">{#each all as x}<i style="width:{(x.v / sum) * 100}%;background:{x.c}"></i>{/each}</div>
    <div class="legend">{#each all as x}<span><i style="background:{x.c}"></i>{x.n} {fmt((x.v / sum) * 100, 1)}%</span>{/each}</div>
  </div>

  <h2>Anggota</h2>
  <div class="grp">
    {#each pc.P as p, i (p.nama)}
      <a class="row" href="#partner-{slug(p.nama)}">
        <div class="rl">
          <div class="av" style="color:{COLORS[i % COLORS.length]}">{p.nama[0]}</div>
          <div style="min-width:0">
            <div class="a">{p.nama}{#if p.keluar}<span class="tag out">keluar</span>{/if}</div>
            <div class="b num" use:marquee>{mask(fmt(p.nilaiSol, 4))} SOL <span class={cls(profSol(p))}>{profSol(p) >= 0 ? "+" : "-"}{mask(fmt(Math.abs(profSol(p)), 4))}</span></div>
          </div>
        </div>
        <div class="r" style="display:flex;align-items:center">
          <div><div class="num">{usd(p.nilaiUsd)}</div><div class="num {cls(p.pnlUsd)}">{sgn(p.pnlUsd)}</div></div>
          <span class="chev">›</span>
        </div>
      </a>
    {/each}
    <a class="row" href="#partner-pengelola">
      <div class="rl">
        <div class="av" style="color:#aeaeb2">{pc.pengelola.nama[0]}</div>
        <div style="min-width:0">
          <div class="a">{pc.pengelola.nama.split(" ")[0]} <span class="tag">pengelola</span></div>
          <div class="b num" use:marquee>{mask(fmt(pc.pengelola.nilaiSol, 4))} SOL <span class="up">+{mask(fmt(Math.abs(pc.pengelola.nilaiSol), 4))}</span></div>
        </div>
      </div>
      <div class="r" style="display:flex;align-items:center">
        <div><div class="num">{usd(pc.pengelola.nilaiUsd)}</div><div class="num {cls(pc.pengelola.pnlUsd)}">{sgn(pc.pengelola.pnlUsd)}</div></div>
        <span class="chev">›</span>
      </div>
    </a>
  </div>
{:else}
  <div class="pt-hero" aria-busy="true">
    <div class="lbl">Dana partner aktif</div>
    <div class="big num"><span class="sk" style="min-width:190px">$0,000.00</span></div>
    <div class="sub num"><span class="sk" style="min-width:200px">0.0000 SOL · NAV 0.0000</span></div>
    <div class="bar"></div>
    <div class="legend"><span class="sk">Nama 00.0%</span><span class="sk">Nama 00.0%</span><span class="sk">Nama 00.0%</span></div>
  </div>

  <h2>Anggota</h2>
  <div class="grp">
    {#each [0, 1, 2] as i (i)}
      <div class="row" aria-busy="true">
        <div class="rl">
          <div class="av sk-box" style="color:transparent">·</div>
          <div style="min-width:0"><div class="a"><span class="sk">Nama</span></div><div class="b num"><span class="sk">0.0000 SOL +0.0000</span></div></div>
        </div>
        <div class="r" style="display:flex;align-items:center"><div><div class="num"><span class="sk">$0,000.00</span></div><div class="num"><span class="sk">+$00.00</span></div></div><span class="chev">›</span></div>
      </div>
    {/each}
  </div>
{/if}
