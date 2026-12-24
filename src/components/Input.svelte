<script>
  import { tick, untrack } from "svelte";
  import { st, acc, haveAll, totalSol, partnerCalc, money, usd as _usd, sgn as _sgn, pinSaved, rememberPin, forgetPin, riwayatPost, transaksiPost, mask } from "../lib/store.svelte.js";
  const usd = (n) => mask(_usd(n));
  const sgn = (n) => mask(_sgn(n));
  import { fmt, tgl, wibToday } from "../lib/logic.js";
  import { SPIN } from "../lib/icons.js";
  import { buzz } from "../lib/ui.js";
  import { flashFields, fold, shakeFields } from "../lib/motion.js";
  import Pills from "./Pills.svelte";
  import Roll from "./Roll.svelte";
  import Swap from "./Swap.svelte";

  let seg = $state("trx");

  // ----- Validasi -----
  let cek = $state([]); // kolom yang sudah diperiksa, sesuai urutan di layar
  let badPin = $state(""); // PIN yang terakhir ditolak server

  const plus = (v, kosong) => (Number(v) > 0 ? "" : v == null ? kosong : "Harus lebih dari 0");
  const pinRule = (pin) => (!pin ? "Isi PIN dulu" : pin === badPin ? "PIN salah" : "");
  // Pesan tiap kolom kalau isinya belum benar, "" kalau sudah.
  const rule = {
    tNama: () => (!partner ? "" : !tNama ? "Pilih partner" : tNama === "__baru" && tTipe !== "Tambah" ? "Partner baru hanya bisa setor" : ""),
    tBaru: () => (!partner || tNama !== "__baru" ? "" : !tBaru.trim() ? "Isi nama partner" : tBaru.trim().length > 30 ? "Paling panjang 30 huruf" : ""),
    tUsd: () => (Number(tUsd) ? "" : uRO ? "Tidak ada saldo untuk ditarik" : "Isi jumlah USD"),
    tP: () => plus(tP, "Isi harga SOL"),
    tS: () => plus(tS, "Isi saldo SOL"),
    tD: () => (tD ? "" : "Isi tanggal"),
    tPin: () => pinRule(tPin),
    iD: () => (iD ? "" : "Isi tanggal"),
    iS: () => plus(iS, "Isi saldo SOL"),
    iP: () => plus(iP, "Isi harga SOL"),
    iPin: () => pinRule(iPinVal()),
  };
  // Dihitung terus dari isiannya, jadi pesannya hilang sendiri begitu kolomnya dibenarkan.
  const err = $derived(Object.fromEntries(cek.map((id) => [id, rule[id]()]).filter((x) => x[1])));

  function periksa(...ids) {
    tMsg = { text: "", kind: "" }; iMsgS = { text: "", kind: "" };
    badPin = ""; cek = ids;
    const bad = Object.keys(err);
    if (!bad.length) { cek = []; return true; }
    shakeFields(...bad);
    return false;
  }

  // Penolakan server: PIN salah ditandai di kolomnya, sisanya (koneksi, data berubah) jadi pesan di bawah tombol.
  function ditolak(j, id, pin) {
    if (j.badPin) {
      badPin = pin; cek = [id];
      if (err[id]) { shakeFields(id); return { text: "", kind: "" }; }
    }
    return { text: j.error, kind: "err" };
  }

  // ----- Setor / tarik -----
  let tNama = $state("");
  let tBaru = $state("");
  let tTipe = $state("Tambah");
  let tUsd = $state(null);
  let tSol = $state(null);
  let tD = $state(wibToday());
  let tP = $state(null);
  let tS = $state(null);
  let tRef = $state(true);
  let tN = $state("");
  let tPin = $state("");
  let tMem = $state(false);
  let uRO = $state(false);
  let tEdit = $state(null);
  let tPOwn = $state(false); // harga sudah diketik sendiri
  let tSOwn = $state(false); // saldo sudah diketik sendiri
  let tDTouched = $state(false);
  let tSaving = $state(false);
  let tMsg = $state({ text: "", kind: "" });

  const names = $derived(st.T ? [...new Set(st.T.rows.map((r) => r.nama))] : []);
  const partner = $derived(acc().partner);
  const tList = $derived(st.T ? st.T.rows.map((r, i) => ({ r, i })).filter((x) => x.r.tipe !== "Awal").reverse() : []);
  const tNet = $derived(tList.reduce((t, x) => t + x.r.usd, 0));

  const tNamaVal = () => (!acc().partner ? "Saya" : tNama === "__baru" ? tBaru.trim() : tNama);
  const tSigned = () => { const v = Number(tUsd) || 0; return tTipe === "Tambah" ? Math.abs(v) : -Math.abs(v); };

  // Jumlah "Tarik semua", harga, dan saldo otomatis dari data live. Harga dan saldo yang diketik sendiri tidak ditimpa.
  function tAuto() {
    if (!st.last) return;
    const pr = st.S.price || st.last.price, live = haveAll() && st.S.price, tot = live ? totalSol() : st.last.sol;
    if (uRO && !tEdit) {
      const pc = partnerCalc(), p = pc && pc.P.find((x) => x.nama === tNamaVal());
      tUsd = p && !p.keluar ? Number(p.nilaiUsd.toFixed(2)) : null;
    }
    const sg = tSigned(), sol = Number(tSol) > 0 && sg ? Math.abs(Number(tSol)) * Math.sign(sg) : 0;
    // Transaksi lama: harga dan saldonya milik hari itu, jadi tidak diisi dari data live.
    if (tEdit) { if (!tPOwn) tP = sol ? Number((sg / sol).toFixed(6)) : tEdit.old.harga; return; }
    // SOL aktual diisi: harga = USD / SOL, supaya setoran tepat sebesar SOL yang benar-benar masuk/keluar.
    if (!tPOwn) tP = sol ? Number((sg / sol).toFixed(6)) : Number(Number(pr).toFixed(4));
    const harga = tPOwn && Number(tP) > 0 ? Number(tP) : pr;
    if (!tSOwn) tS = Number((tot - (tRef ? (sol || sg / harga) : 0)).toFixed(6));
  }

  // Ikuti harga/saldo live dan pilihan nama (tanpa menimpa isian yang sudah diubah).
  $effect(() => {
    void st.T; void st.last; void st.S.price; void totalSol(); void haveAll(); void tTipe; void tNama; void tRef; void tEdit;
    untrack(() => {
      if (!tDTouched && !tEdit) tD = wibToday();
      tAuto();
    });
  });

  // Nama partner default: partner pertama.
  $effect(() => {
    if (!st.T || !partner) return;
    if (tNama !== "__baru" && !names.includes(tNama)) tNama = names[0] ?? "__baru";
  });

  // Ganti akun: kosongkan form dan isi PIN dari perangkat.
  $effect(() => {
    void st.accId;
    untrack(() => {
      tReset();
      tTipe = "Tambah"; uRO = false; tNama = "";
      const pin = pinSaved();
      tPin = pin; tMem = !!pin;
    });
  });

  // Aksi ubah/hapus dari drawer Transaksi (lihat Sheet.svelte).
  $effect(() => {
    const a = st.txAct;
    if (!a) return;
    untrack(() => {
      const r = st.T?.rows[a.i];
      st.txAct = null;
      if (!r) return;
      if (a.type === "edit") editTx(a.i, r);
      else removeTx(a.i, r);
    });
  });

  // Isi dari Riwayat ("Koreksi"): pindah ke segmen Koreksi lalu isi field.
  $effect(() => {
    const p = st.prefill;
    if (!p) return;
    untrack(() => {
      iD = p.d; iS = p.sol; iP = p.price; iDep = p.dep || null; iN = p.note;
      seg = "kor";
      st.prefill = null;
      tick().then(() => flashFields("iD", "iS", "iP", "iDep", "iN"));
    });
  });

  function tReset() {
    tEdit = null; tPOwn = tSOwn = false; tDTouched = false;
    tUsd = null; tSol = null; tN = ""; tBaru = "";
    cek = [];
  }

  function setTipe(v) {
    tTipe = v;
    uRO = v === "Tarik semua";
    tAuto();
    if (uRO) flashFields("tUsd");
  }

  function onNamaChange() { tAuto(); }
  function onUsdInput() { if (!tEdit) tPOwn = tSOwn = false; tAuto(); }
  function onSolInput() { tPOwn = tSOwn = false; tAuto(); }
  function onHargaInput() { tPOwn = true; tAuto(); }
  function onRefChange() { tSOwn = false; tAuto(); }

  async function save() {
    if (!periksa("tNama", "tBaru", "tUsd", "tP", "tS", "tD", "tPin")) return;
    const pin = tPin;
    const row = { d: tD, nama: tNamaVal(), tipe: tTipe, usd: tSigned(), harga: Number(tP), saldo: Number(tS), catatan: tN };
    const body = tEdit == null ? { action: "add", row } : { action: "update", index: tEdit.i, old: tEdit.old, row };
    tSaving = true; tMsg = { text: "Menghubungi server...", kind: "load" };
    const j = await transaksiPost(pin, body);
    tSaving = false;
    if (!j.ok) { if (j.error) tMsg = ditolak(j, "tPin", pin); return; }
    if (tMem) rememberPin(pin); else forgetPin();
    buzz();
    tMsg = { text: "Tersimpan. Situs memperbarui data dalam sekitar 30 detik.", kind: "ok" };
    tReset();
  }

  async function removeTx(i, r) {
    if (!periksa("tPin") || !confirm(`Hapus ${r.nama} ${r.tipe} ${usd(r.usd)} (${r.d})?`)) return;
    const pin = tPin;
    tMsg = { text: "Menghubungi server...", kind: "load" };
    const j = await transaksiPost(pin, { action: "delete", index: i, old: r });
    if (j.ok) { if (tMem) rememberPin(pin); buzz(); tMsg = { text: "Terhapus.", kind: "ok" }; }
    else if (j.error) tMsg = ditolak(j, "tPin", pin);
  }

  function editTx(i, r) {
    tEdit = { i, old: r }; tPOwn = tSOwn = true;
    tNama = r.nama; tBaru = "";
    tTipe = r.tipe; uRO = false;
    tUsd = Math.abs(r.usd); tSol = null; tD = r.d; tP = r.harga; tS = r.saldo; tN = r.catatan || "";
    tMsg = { text: "Mengubah transaksi " + r.d, kind: "info" };
    tick().then(() => flashFields("tNama", "tUsd", "tP", "tS", "tD", "tN"));
    scrollTo({ top: 0, behavior: "smooth" });
  }

  // ----- Koreksi harian -----
  let iD = $state(wibToday());
  let iS = $state(null);
  let iP = $state(null);
  let iDep = $state(null);
  let iN = $state("");
  let iPin = $state("");
  let iMsgS = $state({ text: "", kind: "" });
  let iBusy = $state(false);
  let copyLabel = $state("Salin baris untuk Google Sheet");

  const hasRow = $derived(st.hist.some((x) => x.d === iD));
  const iPinVal = () => iPin || tPin || pinSaved();

  function fillLive() {
    if (st.S.price) iP = Number(st.S.price.toFixed(4));
    if (haveAll()) iS = Number(totalSol().toFixed(6));
    flashFields("iS", "iP");
  }

  async function saveKor(action) {
    const pin = iPinVal();
    iBusy = true; iMsgS = { text: "Menghubungi server...", kind: "load" };
    const payload = action === "delete"
      ? { action: "delete", d: iD }
      : { action: "upsert", d: iD, sol: Number(iS), price: Number(iP), dep: Number(iDep) || 0, note: iN };
    const j = await riwayatPost(pin, payload);
    iBusy = false;
    if (!j.ok) { iMsgS = ditolak(j, "iPin", pin); return; }
    rememberPin(pin); buzz();
    iMsgS = action === "delete"
      ? { text: "Laporan terhapus.", kind: "ok" }
      : { text: "Tersimpan. Situs memperbarui data dalam sekitar 30 detik.", kind: "ok" };
  }

  function saveKorClick() {
    if (periksa("iD", "iS", "iP", "iPin")) saveKor("upsert");
  }
  function delKor() {
    if (periksa("iPin") && confirm("Hapus laporan " + iD + "?")) saveKor("delete");
  }

  async function copyRow() {
    if (!periksa("iD", "iS", "iP")) return;
    const t = [iD, Number(iS), Number(iP), "", "", "", "", iN].join("\t");
    try { await navigator.clipboard.writeText(t); copyLabel = "Tersalin"; }
    catch (_) { copyLabel = "Gagal menyalin"; }
    setTimeout(() => (copyLabel = "Salin baris untuk Google Sheet"), 1500);
  }
</script>

{#snippet msg(m)}
  <div class="msg" class:up={m.kind === "ok"} class:dn={m.kind === "err"} class:mut={m.kind === "load" || m.kind === "info"}>
    <!-- Dikunci ke objek pesannya: salah lagi dengan pesan yang sama tetap bergetar lagi. -->
    {#key m}<span class={m.kind === "err" ? "mo-shake" : "mo-blur"}>{#if m.kind === "load"}{@html SPIN}{:else if m.kind === "ok"}<svg class="cek" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" pathLength="1" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></svg>{/if}{m.text}</span>{/key}
  </div>
{/snippet}

{#snippet salah(t)}
  {#if t}<em class="er" transition:fold={{ gap: 2 }}>{t}</em>{/if}
{/snippet}

{#snippet saveLabel(busy, text)}
  {#key busy}<span class="mo-blur">{#if busy}{@html SPIN}Menyimpan...{:else}<Swap {text} />{/if}</span>{/key}
{/snippet}

<div class="lt"><div><h1>Input</h1></div></div>
<div class="sw"><Pills label="Jenis input" items={[["Setor / Tarik", "trx"], ["Koreksi harian", "kor"]]} value={seg} onpick={(v) => (seg = v)} /></div>

{#if seg === "trx"}
  <div class="fm" data-mo style="--ix:-24px;--iy:0px">
    {#if partner}
      <label class="fd full"><small>Partner</small>
        <select id="tNama" bind:value={tNama} onchange={onNamaChange} aria-invalid={!!err.tNama}>
          {#each names as n}<option value={n}>{n}</option>{/each}
          <option value="__baru">Partner baru...</option>
        </select>
        {@render salah(err.tNama)}
      </label>
      {#if tNama === "__baru"}
        <label class="fd full" transition:fold={{ gap: 8 }}><small>Nama partner baru</small><input id="tBaru" bind:value={tBaru} aria-invalid={!!err.tBaru} />{@render salah(err.tBaru)}</label>
      {/if}
    {/if}

    <div class="full pw"><Pills label="Jenis" items={partner ? [["Setor", "Tambah"], ["Tarik", "Tarik"], ["Tarik semua", "Tarik semua"]] : [["Setor", "Tambah"], ["Tarik", "Tarik"]]} value={tTipe} onpick={setTipe} /></div>

    <label class="fd"><small>Jumlah (USD)</small><input id="tUsd" type="number" inputmode="decimal" step="any" placeholder="0" bind:value={tUsd} readonly={uRO} oninput={onUsdInput} aria-invalid={!!err.tUsd} />{@render salah(err.tUsd)}</label>
    <label class="fd"><small>SOL masuk/keluar</small><input id="tSol" type="number" inputmode="decimal" step="any" placeholder="Harga pasar" bind:value={tSol} oninput={onSolInput} /></label>
    <label class="fd"><small>Harga SOL</small><input id="tP" type="number" inputmode="decimal" step="any" bind:value={tP} oninput={onHargaInput} aria-invalid={!!err.tP} />{@render salah(err.tP)}</label>
    <label class="fd"><small>Saldo sebelum (SOL)</small><input id="tS" type="number" inputmode="decimal" step="any" bind:value={tS} oninput={() => (tSOwn = true)} aria-invalid={!!err.tS} />{@render salah(err.tS)}</label>
    <label class="fd"><small>Tanggal</small><input id="tD" type="date" bind:value={tD} oninput={() => (tDTouched = true)} aria-invalid={!!err.tD} />{@render salah(err.tD)}</label>
    <label class="fd"><small>PIN</small><input id="tPin" type="password" inputmode="numeric" autocomplete="off" bind:value={tPin} aria-invalid={!!err.tPin} />{@render salah(err.tPin)}</label>
    <label class="fd full"><small>Catatan</small><input id="tN" bind:value={tN} /></label>

    {#if !tEdit}
      <label class="ck full" transition:fold={{ gap: 8 }}><span>Dana sudah masuk/keluar di wallet</span><input type="checkbox" bind:checked={tRef} onchange={onRefChange} /></label>
    {/if}
    <label class="ck full"><span>Ingat PIN di perangkat ini</span><input type="checkbox" bind:checked={tMem} /></label>

    <div class="full">
      <button class="btn" type="button" class:loading={tSaving} onclick={save} disabled={tSaving}>
        {@render saveLabel(tSaving, tEdit ? "Simpan perubahan" : "Simpan transaksi")}
      </button>
      {#if tEdit}
        <button class="btn g" type="button" transition:fold onclick={() => { tReset(); tMsg = { text: "", kind: "" }; }}>Batal ubah</button>
      {/if}
      {@render msg(tMsg)}
    </div>
  </div>

  <div class="rk-sec"><span>Transaksi tercatat<span class="n" class:sk={!st.T}>{st.T ? tList.length : 0}</span></span><b class="num {tList.length ? (tNet < 0 ? 'dn' : 'up') : ''}"><span class:sk={!st.T}><Roll value={st.T ? sgn(tNet) : "+$000.00"} /></span></b></div>
  <div class="rk-ls" data-mo="rows">
    {#each tList as x (x.i)}
      <div class="rk-r" role="button" tabindex="0" style="cursor:pointer" onclick={() => (location.hash = "#input-" + x.i)} onkeydown={(e) => { if (e.key === "Enter") location.hash = "#input-" + x.i; }}>
        <span class="m">
          <b>{tgl(x.r.d, { day: "numeric", month: "short" })} · {x.r.nama}<span class="rk-tag {x.r.usd < 0 ? 'out' : 'in'}">{x.r.tipe}</span></b>
          <small class="num">{money(x.r.harga)} · {mask(fmt(x.r.saldo, 4))} SOL</small>
        </span>
        <span class="v num"><span class="rk-pill {x.r.usd < 0 ? 'dn' : 'up'}">{sgn(x.r.usd)}</span></span>
        <span class="chev">›</span>
      </div>
    {:else}
      {#if st.T}
        <div class="rk-r"><span class="m"><small>Belum ada</small></span></div>
      {:else}
        {#each [0, 1, 2] as i (i)}
          <div class="rk-r" aria-busy="true">
            <span class="m"><b><span class="sk">00 Mmm · Nama</span></b><small class="num"><span class="sk">$000.00 · 00.0000 SOL</span></small></span>
            <span class="v num"><span class="rk-pill sk">+$000.00</span></span>
            <span class="chev">›</span>
          </div>
        {/each}
      {/if}
    {/each}
  </div>
{:else}
  <div class="fm" data-mo style="--ix:24px;--iy:0px">
    <label class="fd"><small>Tanggal</small><input id="iD" type="date" bind:value={iD} aria-invalid={!!err.iD} />{@render salah(err.iD)}</label>
    <label class="fd"><small>Setor (+) / tarik (−) USD</small><input id="iDep" type="number" inputmode="decimal" step="any" placeholder="0" bind:value={iDep} /></label>
    <label class="fd"><small>Saldo (SOL)</small><input id="iS" type="number" inputmode="decimal" step="any" bind:value={iS} aria-invalid={!!err.iS} />{@render salah(err.iS)}</label>
    <label class="fd"><small>Harga SOL (USD)</small><input id="iP" type="number" inputmode="decimal" step="any" bind:value={iP} aria-invalid={!!err.iP} />{@render salah(err.iP)}</label>
    <label class="fd full"><small>Catatan</small><textarea id="iN" rows="2" bind:value={iN}></textarea></label>
    <label class="fd full"><small>PIN</small><input id="iPin" type="password" inputmode="numeric" autocomplete="off" bind:value={iPin} aria-invalid={!!err.iPin} />{@render salah(err.iPin)}</label>
    <div class="full">
      <div class="two">
        <button class="btn g" type="button" onclick={fillLive}>Isi dari data live</button>
        <button class="btn g" type="button" onclick={copyRow}><Swap text={copyLabel} /></button>
      </div>
      <button class="btn" type="button" class:loading={iBusy} disabled={iBusy} onclick={saveKorClick}>
        {@render saveLabel(iBusy, "Simpan koreksi")}
      </button>
      {@render msg(iMsgS)}
      {#if hasRow}
        <button class="btn g" style="color:var(--pc-destructive)" type="button" transition:fold disabled={iBusy} onclick={delKor}>Hapus laporan tanggal ini</button>
      {/if}
    </div>
  </div>
{/if}

<style>
  .sw { margin: 8px 16px 12px; padding: 2px; border-radius: 99px; background: var(--pc-surface-1); }
  .fm { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; margin: 0 16px; }
  .full { grid-column: 1 / -1; }
  .pw { padding: 2px; border-radius: 99px; background: var(--pc-surface-1); }
  .fd { display: flex; flex-direction: column; gap: 2px; min-width: 0; margin: 0; padding: 9px 12px 8px; border-radius: 14px; background: var(--pc-surface-1); cursor: text; }
  .fd:focus-within { box-shadow: inset 0 0 0 1.5px var(--pc-primary); }
  .fd:has([aria-invalid="true"]) { box-shadow: inset 0 0 0 1.5px var(--pc-destructive); }
  .er { font-size: 12px; line-height: 16px; font-style: normal; color: var(--pc-destructive); }
  .fd small { font-size: 12px; line-height: 16px; color: var(--pc-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  /* 17px: di bawah 16px Safari iOS memperbesar halaman saat input difokus. */
  .fd input, .fd select, .fd textarea { width: 100%; min-width: 0; padding: 0; border-radius: 0; background: none; font-size: 17px; line-height: 24px; height: 24px; font-variant-numeric: tabular-nums; -webkit-appearance: none; appearance: none; }
  .fd textarea { height: auto; resize: none; }
  .fd input[readonly] { color: var(--pc-text-2); }
  .fd input::placeholder { color: var(--pc-text-3); }
  .fd input[type="date"] { min-height: 24px; }
  .ck { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 0; min-height: 48px; padding: 0 12px; border-radius: 14px; background: var(--pc-surface-1); color: var(--pc-text); font-size: 15px; }
  /* Kotak centang digambar sendiri supaya isi dan centangnya bisa bergerak. */
  .ck input { display: grid; place-items: center; width: 22px; height: 22px; padding: 0; flex: none; border: 1.5px solid var(--pc-text-3); border-radius: 7px; background: transparent; -webkit-appearance: none; appearance: none; transition: background-color .2s, border-color .2s, scale .18s var(--mo-out); }
  .ck input::before { content: ""; width: 6px; height: 11px; margin-top: -3px; border: solid #fff; border-width: 0 2.2px 2.2px 0; rotate: 45deg; scale: .2; opacity: 0; transition: scale .4s var(--mo-bounce), opacity .12s; }
  .ck input:checked { background: var(--pc-primary); border-color: var(--pc-primary); }
  .ck input:checked::before { scale: 1; opacity: 1; }
  .ck input:focus-visible { outline: 2px solid var(--pc-primary); outline-offset: 2px; }
  .ck:active input { scale: .88; }
  .msg > span, .btn > span { display: inline-block; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .two .btn { margin-top: 0; font-size: 15px; padding: 12px 8px; }
  .fm .btn { margin-top: 8px; }
  .two .btn { margin-top: 0; }
  .rk-r .chev { margin-left: 0; }
</style>
