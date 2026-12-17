<script>
  import { onMount } from "svelte";
  import { st, vrows, partnerCalc, partnerHist, money, usd as _usd, sgn as _sgn, sSgn as _sSgn, profSol, mask, trxOn } from "../lib/store.svelte.js";
  const usd = (n) => mask(_usd(n));
  const sgn = (n) => mask(_sgn(n));
  const sSgn = (n) => mask(_sSgn(n));
  import { fmt, cls, slug, tgl } from "../lib/logic.js";
  import { buzz, editInInput } from "../lib/ui.js";
  import PosHistory from "./PosHistory.svelte";

  // Dipakai App: kind = "posisi" | "riwayat" | "partner" | "tx" | null; arg = tanggal, slug partner, atau indeks transaksi; base = tab asal.
  let { kind, arg, base } = $props();

  const open = $derived(!!kind);
  // Konten terakhir tetap tampil saat sheet sedang turun (animasi tutup).
  let shown = $state({ kind: null, arg: "" });
  $effect(() => { if (kind) shown = { kind, arg }; });

  const idxR = $derived(shown.kind === "riwayat" ? vrows().findIndex((r) => r.d === shown.arg) : -1);
  const rs = $derived(shown.kind === "riwayat" ? vrows() : []);
  const r = $derived(idxR >= 0 ? rs[idxR] : null);
  const tx = $derived(shown.kind === "tx" && st.T ? st.T.rows[Number(shown.arg)] ?? null : null);
  const pc = $derived(shown.kind === "partner" ? partnerCalc() : null);
  const pg = $derived(pc && shown.arg === "pengelola" ? null : pc ? pc.P.find((x) => slug(x.nama) === shown.arg) : null);
  const g = $derived(pc && shown.arg === "pengelola" ? pc.pengelola : null);
  // Riwayat profit/loss harian anggota yang dibuka, terbaru di atas.
  const ph = $derived(pg || g ? [...(partnerHist()[g ? "pengelola" : pg.nama] || [])].reverse() : []);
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
    let y0 = 0, t0 = 0, dy = 0, active = false, armed = false, lastY = 0, lastT = 0, vel = 0;
    const el = sheetEl;
    const onStart = (e) => {
      const t = e.touches[0];
      y0 = lastY = t.clientY; t0 = lastT = Date.now(); dy = 0; vel = 0; active = false;
      armed = !!e.target.closest("#grab,#shHead") || bodyEl.scrollTop <= 0;
    };
    const onMove = (e) => {
      if (!armed) return;
      const t = e.touches[0], d = t.clientY - y0;
      if (!active) {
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

<div id="scrim" class:on={open} bind:this={scrimEl} onclick={close} role="presentation"></div>
<div id="sheet" class:on={open} bind:this={sheetEl} role="dialog" aria-modal="true" aria-labelledby="shT">
  <div id="grab"><i></i></div>
  <div id="shHead"><span></span><b id="shT">{title}</b><button id="shClose" type="button" onclick={close}>Tutup</button></div>
  <div id="shBody" bind:this={bodyEl}>
    {#if shown.kind === "posisi"}
      <PosHistory />
    {:else if shown.kind === "riwayat" && r}
      <div class="hero">
        <div class="lbl">{r.live ? "Live, belum final" : "Laporan harian"}</div>
        <div class="big num">{usd(r.usd)}</div>
        <div class="sub num">{mask(fmt(r.sol, 4))} SOL @ {money(r.price)}</div>
        <span class="chg {cls(r.pnlD || 0)}">Hari ini {r.pnlD == null ? "--" : sgn(r.pnlD)}</span>
      </div>
      <div class="grp">
        <div class="kv"><span>PnL total</span><span class="num"><b class={cls(r.pnlT)}>{sgn(r.pnlT)}</b></span></div>
        {#if trxOn(r.d) ?? r.dep}<div class="kv"><span>Setor / tarik hari ini</span><span class="num">{sgn(trxOn(r.d) ?? r.dep)}</span></div>{/if}
        {#if r.dep && trxOn(r.d) != null && Math.abs(r.dep - trxOn(r.d)) > 1e-9}<div class="kv"><span>Dihitung di PnL hari ini</span><span class="num">{sgn(r.dep)}</span></div>{/if}
        {#if r.note}
          <div class="kv blk"><span style="color:var(--pc-text-2)">Catatan</span><div style="margin-top:6px;line-height:1.5;font-size:14px;word-break:break-word">{mask(r.note)}</div></div>
        {/if}
      </div>
      <div class="pn">
        {#if rs[idxR - 1]}<a href="#riwayat-{rs[idxR - 1].d}">‹ {tgl(rs[idxR - 1].d, { day: "numeric", month: "short" })}</a>{:else}<span style="flex:1"></span>{/if}
        {#if rs[idxR + 1]}<a href="#riwayat-{rs[idxR + 1].d}">{tgl(rs[idxR + 1].d, { day: "numeric", month: "short" })} ›</a>{:else}<span style="flex:1"></span>{/if}
      </div>
      <div style="margin:14px 16px 0"><button class="btn g" type="button" onclick={() => editInInput(r)}>Koreksi di Input</button></div>
    {:else if shown.kind === "tx" && tx}
      <div class="hero">
        <div class="lbl">{tx.nama} · {tx.tipe}</div>
        <div class="big num">{sgn(tx.usd)}</div>
        <div class="sub num">harga {money(tx.harga)} · saldo {mask(fmt(tx.saldo, 4))} SOL</div>
      </div>
      {#if tx.catatan}
        <div class="grp">
          <div class="kv blk"><span style="color:var(--pc-text-2)">Catatan</span><div style="margin-top:6px;line-height:1.5;font-size:14px;word-break:break-word">{tx.catatan}</div></div>
        </div>
      {/if}
      <div style="margin:14px 16px 0;display:grid;gap:10px">
        <button class="btn" type="button" onclick={() => txAction("edit")}>Ubah transaksi</button>
        <button class="btn g" style="color:var(--pc-destructive)" type="button" onclick={() => txAction("delete")}>Hapus transaksi</button>
      </div>
    {:else if shown.kind === "partner" && g}
      <div class="hero">
        <div class="lbl">Nilai sekarang</div>
        <div class="big num">{usd(g.nilaiUsd)}</div>
        <div class="sub num">{mask(fmt(g.nilaiSol, 4))} SOL</div>
      </div>
      <div class="grp">
        <div class="kv"><span>Porsi dari total profit</span><span class="num">{fmt(g.porsiLaba * 100, 1)}%</span></div>
        <div class="kv"><span>Sumber</span><span class="num">Bagian profit + sisa unit</span></div>
      </div>
      <h2>Riwayat profit/loss</h2>
      <div class="grp">
        {#each phAll ? ph : ph.slice(0, 10) as h (h.d)}
          <div class="kv blk">
            <div style="display:flex;justify-content:space-between;gap:10px">
              <span style="color:var(--pc-text)">{h.live ? "● " : ""}{tgl(h.d, { day: "numeric", month: "short" })}{#each h.tx as t}<span class="tag {t.usd < 0 ? 'out' : 'in'}">{t.usd < 0 ? "tarik" : "setor"}</span>{/each}{#if h.out}<span class="tag out">keluar</span>{/if}</span>
              <b class="num {cls(h.dUsd)}">{sgn(h.dUsd)}</b>
            </div>
            <div class="mut num" style="font-size:12.5px;margin-top:5px;display:flex;justify-content:space-between;gap:10px">
              <span>Total {sgn(h.pnlUsd)} · {sSgn(h.pnlSol)}</span>
              <span class={cls(h.dSol)}>{sSgn(h.dSol)}</span>
            </div>
          </div>
        {:else}
          <div class="kv"><span>Belum ada data</span></div>
        {/each}
      </div>
      {#if ph.length > 10 && !phAll}<div style="margin:10px 16px 0"><button class="btn g" type="button" onclick={() => (phAll = true)}>Tampilkan semua ({ph.length} hari)</button></div>{/if}
    {:else if shown.kind === "partner" && pg}
      <div class="hero">
        <div class="lbl">{pg.keluar ? "Sudah keluar" : "Nilai sekarang"}</div>
        <div class="big num">{usd(pg.nilaiUsd)}</div>
        <div class="sub num">{mask(fmt(pg.nilaiSol, 4))} SOL</div>
        <span class="chg {cls(pg.pnlUsd)}">PnL {sgn(pg.pnlUsd)}</span>
      </div>
      <div class="grp">
        <div class="kv"><span>Setoran bersih</span><span class="num">{usd(pg.setorBersih)}</span></div>
        <div class="kv"><span>Unit dimiliki</span><span class="num">{fmt(pg.unit, 4)}</span></div>
        <div class="kv"><span>Modal bersih</span><span class="num">{mask(fmt(pg.modalSol, 4))} SOL</span></div>
        <div class="kv"><span>Nilai (SOL)</span><span class="num">{mask(fmt(pg.nilaiSol, 4))} SOL</span></div>
        <div class="kv"><span>Profit (SOL)</span><span class="num"><span class={cls(profSol(pg))}>{sSgn(profSol(pg))}</span></span></div>
        <div class="kv"><span>Porsi modal aktif</span><span class="num">{fmt(pg.porsiModal * 100, 1)}%</span></div>
      </div>
      <h2>Riwayat profit/loss</h2>
      <div class="grp">
        {#each phAll ? ph : ph.slice(0, 10) as h (h.d)}
          <div class="kv blk">
            <div style="display:flex;justify-content:space-between;gap:10px">
              <span style="color:var(--pc-text)">{h.live ? "● " : ""}{tgl(h.d, { day: "numeric", month: "short" })}{#each h.tx as t}<span class="tag {t.usd < 0 ? 'out' : 'in'}">{t.usd < 0 ? "tarik" : "setor"}</span>{/each}{#if h.out}<span class="tag out">keluar</span>{/if}</span>
              <b class="num {cls(h.dUsd)}">{sgn(h.dUsd)}</b>
            </div>
            <div class="mut num" style="font-size:12.5px;margin-top:5px;display:flex;justify-content:space-between;gap:10px">
              <span>Total {sgn(h.pnlUsd)} · {sSgn(h.pnlSol)}</span>
              <span class={cls(h.dSol)}>{sSgn(h.dSol)}</span>
            </div>
          </div>
        {:else}
          <div class="kv"><span>Belum ada data</span></div>
        {/each}
      </div>
      {#if ph.length > 10 && !phAll}<div style="margin:10px 16px 0"><button class="btn g" type="button" onclick={() => (phAll = true)}>Tampilkan semua ({ph.length} hari)</button></div>{/if}
      <h2>Transaksi</h2>
      <div class="grp">
        {#each pg.tx as t}
          <div class="kv blk">
            <div style="display:flex;justify-content:space-between">
              <span style="color:var(--pc-text)">{tgl(t.d, { day: "numeric", month: "short" })}<span class="tag {t.usd < 0 ? 'out' : 'in'}">{t.tipe}</span></span>
              <b class="num {t.usd < 0 ? 'dn' : 'up'}">{sgn(t.usd)}</b>
            </div>
            <div class="mut num" style="font-size:12.5px;margin-top:5px">{mask(fmt(t.sol, 4))} SOL · NAV {fmt(t.nav, 4)} · {fmt(t.unit, 4)} unit</div>
            {#if t.catatan}<div style="font-size:12.5px;margin-top:6px;color:var(--pc-warning);line-height:1.45">{t.catatan}</div>{/if}
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>
