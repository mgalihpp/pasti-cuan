<script>
  import { onMount, tick, untrack } from "svelte";
  import { st, vrows, partnerCalc, partnerHist, money, usd as _usd, sgn as _sgn, sSgn as _sSgn, profSol, pnlSol, mask, trxOn } from "../lib/store.svelte.js";
  const usd = (n) => mask(_usd(n));
  const sgn = (n) => mask(_sgn(n));
  const sSgn = (n) => mask(_sSgn(n));
  import { fmt, cls, slug, tgl } from "../lib/logic.js";
  import { buzz, editInInput } from "../lib/ui.js";
  import { fold } from "../lib/motion.js";
  import PosHistory from "./PosHistory.svelte";
  import Roll from "./Roll.svelte";
  import Spark from "./Spark.svelte";
  import Swap from "./Swap.svelte";

  // Dipakai App: kind = "posisi" | "riwayat" | "partner" | "tx" | null; arg = tanggal, slug partner, atau indeks transaksi; base = tab asal.
  let { kind, arg, base } = $props();

  const open = $derived(!!kind);
  // Konten terakhir tetap tampil saat sheet sedang turun (animasi tutup).
  let shown = $state({ kind: null, arg: "" });
  // Pindah ke hari lain saat sheet sudah terbuka: isinya masuk dari sisi hari itu, bukan dari bawah.
  let side = $state(0), prev = null;
  $effect(() => {
    if (kind) {
      const dir = kind === "riwayat" && prev ? (arg > prev ? 1 : -1) : 0;
      side = dir;
      // Isi sheet dibuat ulang: fokus di tautan hari dikembalikan ke tautan yang sama supaya tidak keluar dari dialog.
      const el = untrack(() => bodyEl);
      const at = dir ? [...el.querySelectorAll(".pn a")].indexOf(document.activeElement) : -1;
      shown = { kind, arg };
      if (at >= 0) tick().then(() => { const l = el.querySelectorAll(".pn a"); (l[at] ?? l[0])?.focus({ preventScroll: true }); });
    }
    prev = kind === "riwayat" ? arg : null;
  });

  const idxR = $derived(shown.kind === "riwayat" ? vrows().findIndex((r) => r.d === shown.arg) : -1);
  const rs = $derived(shown.kind === "riwayat" ? vrows() : []);
  const r = $derived(idxR >= 0 ? rs[idxR] : null);
  const tx = $derived(shown.kind === "tx" && st.T ? st.T.rows[Number(shown.arg)] ?? null : null);
  const pc = $derived(shown.kind === "partner" ? partnerCalc() : null);
  const pg = $derived(pc && shown.arg === "pengelola" ? null : pc ? pc.P.find((x) => slug(x.nama) === shown.arg) : null);
  const g = $derived(pc && shown.arg === "pengelola" ? pc.pengelola : null);
  // Riwayat profit/loss harian anggota yang dibuka: phAsc urut tanggal (grafik), ph terbaru di atas (daftar).
  const phAsc = $derived(pg || g ? partnerHist()[g ? "pengelola" : pg.nama] || [] : []);
  const ph = $derived([...phAsc].reverse());
  let phAll = $state(false);
  $effect(() => { void shown.arg; phAll = false; });

  const title = $derived.by(() => {
    if (shown.kind === "posisi") return "Riwayat posisi";
    if (shown.kind === "riwayat" && r) return tgl(r.d, { day: "numeric", month: "long", year: "numeric" });
    if (shown.kind === "tx" && tx) return tgl(tx.d, { day: "numeric", month: "long", year: "numeric" });
    if (shown.kind === "partner" && g) return g.nama;
    if (shown.kind === "partner" && pg) return pg.nama;
    return "";
  });

  let sheetEl = $state(null);
  let bodyEl = $state(null);
  let scrimEl = $state(null);

  function close() {
    if (!kind) return;
    location.hash = "#" + base;
  }

  // Ubah atau hapus transaksi: form Input yang mengerjakannya (butuh PIN di sana).
  function txAction(type) {
    st.txAct = { type, i: Number(shown.arg) };
    location.hash = "#input";
  }

  onMount(() => {
    const onKey = (e) => { if (e.key === "Escape" && open) close(); };
    addEventListener("keydown", onKey);

    // Tarik ke bawah untuk menutup (mengikuti jari 1:1).
    let x0 = 0, y0 = 0, t0 = 0, dy = 0, active = false, armed = false, lastY = 0, lastT = 0, vel = 0;
    const el = sheetEl;
    const onStart = (e) => {
      const t = e.touches[0];
      x0 = t.clientX; y0 = lastY = t.clientY; t0 = lastT = Date.now(); dy = 0; vel = 0; active = false;
      armed = !!e.target.closest("#grab,#shHead") || bodyEl.scrollTop <= 0;
    };
    const onMove = (e) => {
      if (!armed) return;
      const t = e.touches[0], d = t.clientY - y0, ax = Math.abs(t.clientX - x0);
      if (!active) {
        if (ax > 6 && ax > Math.abs(d)) { armed = false; return; } // geser menyamping: menyusuri grafik, bukan menutup
        if (d > 6 && (e.target.closest("#grab,#shHead") || bodyEl.scrollTop <= 0)) { active = true; el.classList.add("drag"); }
        else if (d < -6) { armed = false; return; }
        else return;
      }
      if (e.cancelable) e.preventDefault();
      dy = Math.max(0, d);
      const now = Date.now();
      vel = (t.clientY - lastY) / Math.max(1, now - lastT);
      lastY = t.clientY; lastT = now;
      el.style.transform = `translate(-50%,${dy}px)`;
      scrimEl.style.opacity = String(Math.max(0, 1 - dy / 500));
    };
    const onEnd = () => {
      scrimEl.style.opacity = "";
      if (!active) return;
      active = false; el.classList.remove("drag");
      if (dy > 120 || vel > 0.55) { buzz(); close(); }
      else el.style.transform = "";
      dy = 0;
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    return () => {
      removeEventListener("keydown", onKey);
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
    };
  });

  // Kunci scroll halaman saat sheet terbuka.
  $effect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    if (sheetEl) sheetEl.style.transform = "";
  });
</script>

{#snippet pnlSpark(w, h)}
  <Spark v={phAsc.map((x) => x.pnlUsd)} {w} {h} base={0} labels={phAsc.map((x) => tgl(x.d, { day: "numeric", month: "short", year: "numeric" }))} format={sgn} label="PnL total sepanjang riwayat" />
{/snippet}

<div id="scrim" class:on={open} bind:this={scrimEl} onclick={close} role="presentation"></div>
<div id="sheet" class="mo-gate" class:on={open} bind:this={sheetEl} role="dialog" aria-modal="true" aria-labelledby="shT">
  <div id="grab"><i></i></div>
  <div id="shHead"><span></span><b id="shT"><Swap text={title} /></b><button id="shClose" type="button" onclick={close}>Tutup</button></div>
  <div id="shBody" bind:this={bodyEl}>
    {#key shown.kind + shown.arg}<div class="shc" style={side ? `--ix:${side * 36}px;--iy:0px` : null}>
    {#if shown.kind === "posisi"}
      <PosHistory />
    {:else if shown.kind === "riwayat" && r}
      <div class="rk-hero">
        <span class="rk-big num"><Roll pop value={usd(r.usd)} /></span>
        <div class="rk-sub num">{mask(fmt(r.sol, 4))} SOL @ {money(r.price)}</div>
        <div class="rk-chips num">{#if r.live}<span class="rk-cp"><i class="rk-ld"></i></span>{/if}{#if r.pnlD != null}<span class="rk-cp {cls(r.pnlD)}">{sgn(r.pnlD)}</span>{/if}</div>
      </div>
      <div class="rk-gd" data-mo>
        <div class="rk-t"><small>PnL total</small><b class="num {cls(r.pnlT)}">{sgn(r.pnlT)}</b><em class="num {cls(pnlSol(r))}">{sSgn(pnlSol(r))}</em></div>
        <div class="rk-t"><small>Setor / tarik</small><b class="num">{(trxOn(r.d) ?? r.dep) ? sgn(trxOn(r.d) ?? r.dep) : "$0.00"}</b><em class="num">{r.dep && trxOn(r.d) != null && Math.abs(r.dep - trxOn(r.d)) > 1e-9 ? "di PnL " + sgn(r.dep) : "\u00a0"}</em></div>
        {#if r.note}<div class="rk-t full"><small>Catatan</small><p class="nt">{mask(r.note)}</p></div>{/if}
      </div>
      <div class="pn">
        {#if rs[idxR - 1]}<a href="#riwayat-{rs[idxR - 1].d}">‹ {tgl(rs[idxR - 1].d, { day: "numeric", month: "short" })}</a>{:else}<span style="flex:1"></span>{/if}
        {#if rs[idxR + 1]}<a href="#riwayat-{rs[idxR + 1].d}">{tgl(rs[idxR + 1].d, { day: "numeric", month: "short" })} ›</a>{:else}<span style="flex:1"></span>{/if}
      </div>
      <div style="margin:14px 16px 0"><button class="btn g" type="button" onclick={() => editInInput(r)}>Koreksi di Input</button></div>
    {:else if shown.kind === "tx" && tx}
      <div class="rk-hero">
        <span class="rk-big num {tx.usd < 0 ? 'dn' : 'up'}"><Roll pop value={sgn(tx.usd)} /></span>
        <div class="rk-sub">{tx.nama}</div>
        <div class="rk-chips"><span class="rk-cp {tx.usd < 0 ? 'dn' : 'up'}">{tx.tipe}</span></div>
      </div>
      <div class="rk-gd" data-mo="pop">
        <div class="rk-t"><small>Harga SOL</small><b class="num">{money(tx.harga)}</b></div>
        <div class="rk-t"><small>Saldo sebelum</small><b class="num">{mask(fmt(tx.saldo, 4))} SOL</b></div>
        {#if tx.catatan}<div class="rk-t full"><small>Catatan</small><p class="nt">{tx.catatan}</p></div>{/if}
      </div>
      <div style="margin:14px 16px 0;display:grid;gap:10px">
        <button class="btn" type="button" onclick={() => txAction("edit")}>Ubah transaksi</button>
        <button class="btn g" style="color:var(--pc-destructive)" type="button" onclick={() => txAction("delete")}>Hapus transaksi</button>
      </div>
    {:else if shown.kind === "partner" && g}
      <div class="rk-hero">
        <span class="rk-big num"><Roll pop value={usd(g.nilaiUsd)} /></span>
        <div class="rk-sub num">{mask(fmt(g.nilaiSol, 4))} SOL</div>
        <div class="rk-chips num"><span class="rk-cp {cls(g.pnlUsd)}">{sgn(g.pnlUsd)}</span></div>
      </div>
      <div class="rk-gd" data-mo="side">
        <div class="rk-t"><small>Porsi dari total profit</small><b class="num">{fmt(g.porsiLaba * 100, 1)}%</b><em>Bagian profit + sisa unit</em></div>
        <div class="rk-t"><small>PnL<span class="n">{ph.length} hari</span></small><b class="num {cls(g.pnlUsd)}">{sgn(g.pnlUsd)}</b>{@render pnlSpark(120, 20)}</div>
      </div>
      <div class="rk-sec"><span>Riwayat profit/loss<span class="n">{ph.length}</span></span>{#if ph[0]}<b class="num {cls(ph[0].pnlUsd)}">{sgn(ph[0].pnlUsd)}</b>{/if}</div>
      <div class="rk-ls" data-mo="rows">
        {#each phAll ? ph : ph.slice(0, 10) as h (h.d)}
          <div class="rk-r">
            <span class="m">
              <b>{#if h.live}<i class="rk-ld"></i>{/if}{tgl(h.d, { weekday: "short", day: "numeric", month: "short" })}{#each h.tx as t}<span class="rk-tag {t.usd < 0 ? 'out' : 'in'}">{t.usd < 0 ? "tarik" : "setor"}</span>{/each}{#if h.out}<span class="rk-tag out">keluar</span>{/if}</b>
              <small class="num">Total {sgn(h.pnlUsd)} · {sSgn(h.pnlSol)}</small>
            </span>
            <span class="v num"><span class="rk-pill {cls(h.dUsd)}">{sgn(h.dUsd)}</span><small class={cls(h.dSol)}>{sSgn(h.dSol)}</small></span>
          </div>
        {:else}
          <div class="rk-r"><span class="m"><small>Belum ada data</small></span></div>
        {/each}
      </div>
      {#if ph.length > 10 && !phAll}<div style="margin:10px 16px 0" out:fold><button class="btn g" type="button" onclick={() => (phAll = true)}>Tampilkan semua ({ph.length} hari)</button></div>{/if}
    {:else if shown.kind === "partner" && pg}
      <div class="rk-hero">
        <span class="rk-big num"><Roll pop value={usd(pg.nilaiUsd)} /></span>
        <div class="rk-sub num">{mask(fmt(pg.nilaiSol, 4))} SOL</div>
        <div class="rk-chips num">{#if pg.keluar}<span class="rk-cp dn">keluar</span>{/if}<span class="rk-cp {cls(pg.pnlUsd)}">{sgn(pg.pnlUsd)}</span></div>
      </div>
      <div class="rk-gd" data-mo="pop">
        <div class="rk-t"><small>Setoran bersih</small><b class="num">{usd(pg.setorBersih)}</b></div>
        <div class="rk-t"><small>Profit (SOL)</small><b class="num {cls(profSol(pg))}">{sSgn(profSol(pg))}</b></div>
        <div class="rk-t"><small>Modal bersih</small><b class="num">{mask(fmt(pg.modalSol, 4))} SOL</b></div>
        <div class="rk-t"><small>Nilai (SOL)</small><b class="num">{mask(fmt(pg.nilaiSol, 4))} SOL</b></div>
        <div class="rk-t"><small>Unit dimiliki</small><b class="num">{fmt(pg.unit, 4)}</b></div>
        <div class="rk-t"><small>Porsi modal aktif</small><b class="num">{fmt(pg.porsiModal * 100, 1)}%</b></div>
        <div class="rk-t full"><small>PnL<span class="n">{ph.length} hari</span></small><b class="num {cls(pg.pnlUsd)}">{sgn(pg.pnlUsd)}</b>{@render pnlSpark(320, 36)}</div>
      </div>
      <div class="rk-sec"><span>Riwayat profit/loss<span class="n">{ph.length}</span></span>{#if ph[0]}<b class="num {cls(ph[0].pnlUsd)}">{sgn(ph[0].pnlUsd)}</b>{/if}</div>
      <div class="rk-ls" data-mo="rows">
        {#each phAll ? ph : ph.slice(0, 10) as h (h.d)}
          <div class="rk-r">
            <span class="m">
              <b>{#if h.live}<i class="rk-ld"></i>{/if}{tgl(h.d, { weekday: "short", day: "numeric", month: "short" })}{#each h.tx as t}<span class="rk-tag {t.usd < 0 ? 'out' : 'in'}">{t.usd < 0 ? "tarik" : "setor"}</span>{/each}{#if h.out}<span class="rk-tag out">keluar</span>{/if}</b>
              <small class="num">Total {sgn(h.pnlUsd)} · {sSgn(h.pnlSol)}</small>
            </span>
            <span class="v num"><span class="rk-pill {cls(h.dUsd)}">{sgn(h.dUsd)}</span><small class={cls(h.dSol)}>{sSgn(h.dSol)}</small></span>
          </div>
        {:else}
          <div class="rk-r"><span class="m"><small>Belum ada data</small></span></div>
        {/each}
      </div>
      {#if ph.length > 10 && !phAll}<div style="margin:10px 16px 0" out:fold><button class="btn g" type="button" onclick={() => (phAll = true)}>Tampilkan semua ({ph.length} hari)</button></div>{/if}
      <div class="rk-sec"><span>Transaksi<span class="n">{pg.tx.length}</span></span><b class="num">{usd(pg.setorBersih)}</b></div>
      <div class="rk-ls" data-mo="rows">
        {#each pg.tx as t}
          <div class="rk-r">
            <span class="m">
              <b>{tgl(t.d, { day: "numeric", month: "short" })}<span class="rk-tag {t.usd < 0 ? 'out' : 'in'}">{t.tipe}</span></b>
              <small class="num">{mask(fmt(t.sol, 4))} SOL · NAV {fmt(t.nav, 4)} · {fmt(t.unit, 4)} unit</small>
              {#if t.catatan}<small class="wn">{t.catatan}</small>{/if}
            </span>
            <span class="v num"><span class="rk-pill {t.usd < 0 ? 'dn' : 'up'}">{sgn(t.usd)}</span></span>
          </div>
        {/each}
      </div>
    {/if}
    </div>{/key}
  </div>
</div>

<style>
  .nt { margin: 4px 0 0; font-size: 14px; line-height: 1.5; word-break: break-word; white-space: normal; }
  .rk-r .m small.wn { white-space: normal; color: var(--pc-warning); line-height: 1.45; }
  :global(#shBody) .rk-hero { padding-top: 10px; }
  :global(#shBody) .pn, :global(#shBody) .rk-sec { margin-top: 16px; }
</style>
