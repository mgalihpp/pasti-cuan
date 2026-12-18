<script>
  import { onMount } from "svelte";
  import { st, vrows, trxOn, usd as _usd, sgn as _sgn, mask } from "../lib/store.svelte.js";
  const usd = (n) => mask(_usd(n));
  const sgn = (n) => mask(_sgn(n));
  import { cls, tgl } from "../lib/logic.js";
  import { buzz, editInInput } from "../lib/ui.js";
  import { marquee } from "../lib/marquee.js";

  let listEl = $state(null);
  const list = $derived([...vrows()].reverse());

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
<div class="grp" style="margin-top:12px" bind:this={listEl}>
  {#each list as r (r.d)}
    <div class="swrow" data-d={r.d}>
      <div class="swact" data-edit={r.d}>Koreksi</div>
      <a class="row" href="#riwayat-{r.d}">
        <div style="min-width:0">
          <div class="a">{r.live ? "● " : ""}{tgl(r.d, { day: "numeric", month: "short" })}{#each [trxOn(r.d) ?? r.dep] as t}{#if t}<span class="tag {t < 0 ? 'out' : 'in'}">{t < 0 ? "tarik" : "setor"} {usd(Math.abs(t))}</span>{/if}{/each}</div>
          <div class="b" use:marquee>{(r.note || "").slice(0, 60)}</div>
        </div>
        <div class="r">
          <div class="num">{usd(r.usd)}</div>
          <div class="num {cls(r.pnlD || 0)}">{r.pnlD == null ? "" : sgn(r.pnlD)}</div>
        </div>
      </a>
    </div>
  {:else}
    {#each [0, 1, 2, 3, 4, 5, 6] as i (i)}
      <div class="row" aria-busy="true">
        <div style="min-width:0"><div class="a"><span class="sk">00 Mmm</span></div><div class="b"><span class="sk">Live: wallet 0.0000 + posisi 0.0000</span></div></div>
        <div class="r"><div class="num"><span class="sk">$0,000.00</span></div><div class="num"><span class="sk">+$00.00</span></div></div>
      </div>
    {/each}
  {/each}
</div>
