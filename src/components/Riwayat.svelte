<script>
  import { onMount } from "svelte";
  import { st, vrows, trxOn, usd as _usd, sgn as _sgn, csgn, sSgn, pnlSol, mask } from "../lib/store.svelte.js";
  const usd = (n) => mask(_usd(n));
  const sgn = (n) => mask(_sgn(n));
  import { fmt, cls, tgl } from "../lib/logic.js";
  import { buzz, editInInput } from "../lib/ui.js";
  import { marquee } from "../lib/marquee.js";
  import Roll from "./Roll.svelte";

  let listEl = $state(null);
  const V = $derived(vrows());
  const list = $derived([...V].reverse());
  const ld = $derived(!V.length);
  const L = $derived(V[V.length - 1] ?? { usd: 0, pnlT: 0, pnlD: null, d: "0000-00-00", sol: 0 });
  const pct = $derived(L.usd - L.pnlT ? (L.pnlT / (L.usd - L.pnlT)) * 100 : 0);
  const days = $derived(V.filter((r) => r.pnlD != null));
  const nUp = $derived(days.filter((r) => r.pnlD >= 0).length);
  const best = $derived(days.reduce((a, r) => (!a || r.pnlD > a.pnlD ? r : a), null));
  const worst = $derived(days.reduce((a, r) => (!a || r.pnlD < a.pnlD ? r : a), null));
  // 30 hari terakhir sebagai batang mini.
  const last = $derived(days.slice(-30));
  const sum30 = $derived(last.reduce((t, r) => t + r.pnlD, 0));
  const vmax = $derived(Math.max(1e-9, ...last.map((r) => Math.abs(r.pnlD))));
  // Kelompok per bulan (terbaru dulu) dengan total PnL bulan itu di judulnya.
  const months = $derived.by(() => {
    const out = [];
    for (const r of list) {
      const k = r.d.slice(0, 7);
      let g = out[out.length - 1];
      if (!g || g.k !== k) out.push((g = { k, rows: [], pnl: 0 }));
      g.rows.push(r); g.pnl += r.pnlD || 0;
    }
    return out;
  });
  const dd = (d) => tgl(d, { day: "numeric", month: "short" });

  onMount(() => {
    // Geser baris ke kiri (Koreksi). Gerakan horizontal menggeser baris; vertikal dibiarkan untuk scroll.
    let el = null, x0 = 0, y0 = 0, dx = 0, mode = "", openRow = null, moved = false;
    const base = (r) => r.querySelector(".row");
    const reset = (r) => { base(r).style.transform = ""; if (openRow === r) openRow = null; };
    const onStart = (e) => {
      const r = e.target.closest(".swrow");
      if (!r) return;
      if (openRow && openRow !== r) reset(openRow);
      el = r; const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; dx = 0; mode = ""; moved = false; r.classList.add("drag");
    };
    const onMove = (e) => {
      if (!el) return;
      const t = e.touches[0], ax = t.clientX - x0, ay = t.clientY - y0;
      if (!mode) { if (Math.abs(ax) > 8 && Math.abs(ax) > Math.abs(ay)) mode = "h"; else if (Math.abs(ay) > 8) mode = "v"; else return; }
      if (mode !== "h") return;
      moved = true;
      const b = el === openRow ? -88 : 0;
      dx = Math.max(-110, Math.min(0, b + ax));
      base(el).style.transform = `translateX(${dx}px)`;
    };
    const onEnd = () => {
      if (!el) return;
      const r = el; r.classList.remove("drag");
      if (mode === "h") {
        if (dx < -44) { base(r).style.transform = "translateX(-88px)"; openRow = r; buzz(); }
        else { reset(r); if (openRow === r) openRow = null; }
      }
      el = null;
      if (moved) setTimeout(() => (moved = false), 50);
    };
    const onClick = (e) => {
      const a = e.target.closest("[data-edit]");
      if (a) { const r = vrows().find((x) => x.d === a.dataset.edit); if (r) editInInput(r); return; }
      if (moved) { e.preventDefault(); return; }
      if (openRow) { e.preventDefault(); reset(openRow); }
    };
    const L = listEl;
    L.addEventListener("touchstart", onStart, { passive: true });
    L.addEventListener("touchmove", onMove, { passive: true });
    L.addEventListener("touchend", onEnd);
    L.addEventListener("click", onClick, true);
    return () => {
      L.removeEventListener("touchstart", onStart);
      L.removeEventListener("touchmove", onMove);
      L.removeEventListener("touchend", onEnd);
      L.removeEventListener("click", onClick, true);
    };
  });
</script>

<div class="lt"><div><h1>Riwayat</h1></div></div>
<div class="rk-hero" aria-busy={ld}>
  <span class="rk-big num {ld ? '' : cls(L.pnlT)}"><span class:sk={ld} style:min-width={ld ? "200px" : null}><Roll value={ld ? "+$000.00" : sgn(L.pnlT)} /></span></span>
  <div class="rk-sub num"><span class:sk={ld} style:min-width={ld ? "110px" : null}><Roll value={ld ? "+0.0000 SOL" : mask(sSgn(pnlSol(L)))} /></span></div>
  <div class="rk-chips num">
    {#if ld}<span class="sk" style="min-width:150px">+00.0% · 00/00</span>
    {:else}<span class="rk-cp {cls(pct)}">{mask((pct >= 0 ? "+" : "") + fmt(pct, 1) + "%")}</span><span class="rk-cp up">{nUp} profit</span><span class="rk-cp dn">{days.length - nUp} rugi</span>{/if}
  </div>
</div>

<div class="rk-gd" data-mo="pop">
  <a class="rk-t" href={best ? "#riwayat-" + best.d : null}>
    <small>Hari terbaik</small>
    <b class="num {best ? cls(best.pnlD) : ''}"><span class:sk={ld}><Roll value={best ? mask(csgn(best.pnlD)) : "+$00.00"} /></span></b>
    <em class="num"><span class:sk={ld}>{best ? dd(best.d) : "00 Mmm"}</span></em>
  </a>
  <a class="rk-t" href={worst ? "#riwayat-" + worst.d : null}>
    <small>Hari terburuk</small>
    <b class="num {worst ? cls(worst.pnlD) : ''}"><span class:sk={ld}><Roll value={worst ? mask(csgn(worst.pnlD)) : "-$00.00"} /></span></b>
    <em class="num"><span class:sk={ld}>{worst ? dd(worst.d) : "00 Mmm"}</span></em>
  </a>
  <div class="rk-t full">
    <small>PnL harian<span class="n">{ld ? 30 : last.length} hari</span></small>
    <b class="num {ld ? '' : cls(sum30)}"><span class:sk={ld}><Roll value={ld ? "+$000.00" : mask(csgn(sum30))} /></span></b>
    <span class="rk-mbr" style:--n={ld ? 30 : last.length}>{#if ld}{#each { length: 30 } as _}<i class="nil"></i>{/each}{:else}{#each last as r, i (r.d)}<i class="{r.pnlD >= 0 ? 'up' : 'dn'} mo-gy" style:--b={i / last.length} style:height={Math.max(10, (Math.abs(r.pnlD) / vmax) * 100) + "%"}></i>{/each}{/if}</span>
  </div>
</div>

<div bind:this={listEl}>
  {#each months as g (g.k)}
    <div class="rk-sec"><span>{tgl(g.k + "-01", { month: "long", year: "numeric" })}<span class="n">{g.rows.length}</span></span><b class="num {cls(g.pnl)}">{mask(csgn(g.pnl))}</b></div>
    <div class="rk-ls" data-mo="rows">
      {#each g.rows as r (r.d)}
        {@const t = trxOn(r.d) ?? r.dep}
        <div class="swrow" data-d={r.d}>
          <div class="swact" data-edit={r.d}>Koreksi</div>
          <a class="row rk-r" href="#riwayat-{r.d}">
            <span class="m">
              <b>{#if r.live}<i class="rk-ld"></i>{/if}{tgl(r.d, { weekday: "short", day: "numeric", month: "short" })}{#if t}<span class="rk-tag {t < 0 ? 'out' : 'in'}">{t < 0 ? "tarik" : "setor"} {usd(Math.abs(t))}</span>{/if}</b>
              <small use:marquee>{(r.note || "").slice(0, 60)}</small>
            </span>
            <span class="v num"><b>{#if r.live}<Roll value={usd(r.usd)} />{:else}{usd(r.usd)}{/if}</b><span class="rk-pill {r.pnlD == null ? '' : cls(r.pnlD)}">{r.pnlD == null ? "--" : mask(csgn(r.pnlD))}</span></span>
          </a>
        </div>
      {/each}
    </div>
  {:else}
    <div class="rk-sec" aria-busy="true"><span><span class="sk">Desember 2026</span></span><b><span class="sk">+$000.00</span></b></div>
    <div class="rk-ls">
      {#each [0, 1, 2, 3, 4, 5, 6] as i (i)}
        <div class="rk-r" aria-busy="true">
          <span class="m"><b><span class="sk">Sen, 00 Mmm</span></b><small><span class="sk">Live: wallet 0.0000 + posisi 0.0000</span></small></span>
          <span class="v num"><b><span class="sk">$0,000.00</span></b><span class="rk-pill sk">+$00.00</span></span>
        </div>
      {/each}
    </div>
  {/each}
</div>

<style>
  .rk-r .m b { overflow: visible; }
  .rk-r .rk-pill { min-width: 64px; }
</style>
