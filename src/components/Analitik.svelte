<script>
  // Analitik halaman posisi: fee posisi sendiri, grafik volume/fee pool (gaya Health) dan sorotan pola waktu.
  // Data pool per jam dari API data Meteora; semua pengelompokan waktu dalam WIB.
  import { onMount, untrack } from "svelte";
  import { fade } from "svelte/transition";
  import { st, getVolHist, getPosStats, getOhlcv, getBinLiq, money, curOk } from "../lib/store.svelte.js";
  import { simulate, liqSeries, fillGaps, rangePct } from "../lib/sim.js";
  import { fmt, numFmt } from "../lib/logic.js";
  import { marquee } from "../lib/marquee.js";
  import { blurIn, fold, late, rise } from "../lib/motion.js";
  import Pills from "./Pills.svelte";
  import Roll from "./Roll.svelte";
  import Swap from "./Swap.svelte";

  let { addr, info = null, hasPos = false, bins = null } = $props();

  const WIB = 7 * 3600000, HR = 3600000, DAY = 864e5;
  const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
  const HARI_L = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
  const COL = { vol: "#409CFF", fee: "#30D158", mine: "#FF9F0A" };

  // ----- data -----
  let hist = $state(null);
  let histErr = $state(false);
  let pos = $state(null);
  let tok = 0;
  async function loadHist() {
    const my = ++tok, a = addr;
    try { const r = await getVolHist(a, 31); if (my === tok) { hist = r; histErr = false; } } catch (_) { if (my === tok) histErr = !hist; }
  }
  async function loadPos() {
    const a = addr;
    try { const p = await getPosStats(a); if (a === addr) pos = p; } catch (_) {}
  }
  // Harga per jam 30 hari, untuk waktu dalam range di simulasi.
  let px = $state(null);
  async function loadPx() {
    const a = addr;
    try { const r = await getOhlcv(a, "1h", 30); if (a === addr) px = r; } catch (_) { if (a === addr && !px) px = []; }
  }
  $effect(() => { void addr; hist = null; loadHist(); });
  $effect(() => { void addr; px = null; loadPx(); });
  $effect(() => { void addr; if (hasPos) loadPos(); else pos = null; });
  onMount(() => {
    const iv = setInterval(() => { if (!document.hidden) { loadHist(); if (hasPos) loadPos(); } }, 120000);
    return () => clearInterval(iv);
  });

  // ----- format -----
  const cmp = (v, d) => numFmt(curOk() ? "id-ID" : "en-US", { notation: "compact", maximumFractionDigits: d }).format(curOk() ? v * st.FX.idr : v);
  const usd = (v) => (curOk() ? "Rp " : "$") + cmp(v, v * (curOk() ? st.FX.idr : 1) < 100 ? 2 : 1);
  const axl = (v) => (v === 0 ? "0" : curOk() ? cmp(v, 1) : "$" + cmp(v, 1));
  const pct = (v) => fmt(v, v < 10 ? 2 : 1) + "%";
  const jam = (h) => String(((h % 24) + 24) % 24).padStart(2, "0") + ".00";
  const wib = (t) => new Date(t + WIB);
  const dkey = (t) => wib(t).toISOString().slice(0, 10);
  const hourOf = (t) => wib(t).getUTCHours();
  const dowOf = (t) => (wib(t).getUTCDay() + 6) % 7;
  const dk = (i) => new Date(Date.parse(dkey(Date.now())) - i * DAY).toISOString().slice(0, 10); // i hari lalu (WIB)
  const tglK = (k, o = { day: "numeric", month: "short" }) => new Date(k + "T00:00:00Z").toLocaleDateString("id-ID", { ...o, timeZone: "UTC" });
  const med = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };
  const umur = (ms) => { const h = Math.max(1, Math.floor(ms / HR)), d = Math.floor(h / 24); return d ? d + " hari" + (h % 24 ? " " + (h % 24) + " jam" : "") : h + " jam"; };

  // ----- posisi kamu -----
  // Porsi fee pool yang masuk ke posisi: fee 24 jam posisi dibagi fee 24 jam pool.
  const poolFpt = $derived(info?.fee24 > 0 && info?.tvl > 0 ? (info.fee24 / info.tvl) * 100 : null);
  const share = $derived(pos && info?.fee24 > 0 ? Math.min(1, ((pos.fpt / 100) * pos.val) / info.fee24) : null);
  const age = $derived(pos ? Date.now() - pos.open : 0);

  // ----- metrik -----
  const MET = $derived([["Volume", "vol"], ["Fee", "fee"], ...(share > 0 ? [["Fee kamu", "mine"]] : [])]);
  let metPick = $state("vol");
  const met = $derived(metPick === "mine" && !(share > 0) ? "fee" : metPick);
  const MET_L = { vol: "Volume", fee: "Fee pool", mine: "Perkiraan fee kamu" };
  const col = $derived(COL[met]);
  const pts = $derived(hist ? hist.map((r) => ({ t: r.t, v: met === "vol" ? r.vol : met === "fee" ? r.fee : r.fee * share })) : null);
  const daily = $derived.by(() => {
    if (!pts) return null;
    const m = new Map();
    for (const p of pts) { const k = dkey(p.t); m.set(k, (m.get(k) || 0) + p.v); }
    return m;
  });

  // ----- grafik utama -----
  const RANGES = [["24J", 1], ["7H", 7], ["30H", 30]];
  let range = $state(7);
  const bars = $derived.by(() => {
    if (!pts) return null;
    if (range === 1) {
      // 24 slot jam tetap sampai jam berjalan, sama seperti 7H: jam yang datanya belum masuk tetap tampil (0), slot terakhir = jam ini.
      const m = new Map(pts.map((p) => [Math.floor(p.t / HR), p.v]));
      const h0 = Math.floor(Date.now() / HR);
      return Array.from({ length: 24 }, (_, i) => { const h = h0 - 23 + i; return { t: h * HR, v: m.get(h) || 0, now: i === 23 }; });
    }
    const out = [];
    for (let i = range - 1; i >= 0; i--) { const k = dk(i); out.push({ k, t: Date.parse(k) - WIB, v: daily.get(k) || 0, now: i === 0 }); }
    return out;
  });
  const total = $derived(bars ? bars.reduce((s, b) => s + b.v, 0) : 0);
  const span = $derived(!bars?.length ? "" : range === 1 ? "24 jam terakhir" : tglK(bars[0].k) + " – " + tglK(bars[bars.length - 1].k));

  let cw = $state(320);
  const CH = 168, AXW = 44, XB = 22;
  function nice(mx) {
    if (!(mx > 0)) return { step: 1, top: 3 };
    const raw = mx / 3, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    const s = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
    return { step: s, top: Math.ceil(mx / s) * s };
  }
  const geo = $derived.by(() => {
    if (!bars?.length) return null;
    const n = bars.length, pw = Math.max(100, cw - AXW), slot = pw / n;
    const { step, top } = nice(Math.max(...bars.map((b) => b.v)));
    const y = (v) => CH - (v / top) * (CH - 6);
    const ticks = [];
    for (let v = 0; v <= top + step / 1e6; v += step) ticks.push(v);
    const bw = Math.max(2, Math.min(slot * (n > 20 ? 0.62 : 0.56), 28));
    const xl = bars.map((b, i) => {
      if (range === 1) return hourOf(b.t) % 6 === 0 ? jam(hourOf(b.t)).slice(0, 2) : "";
      if (range === 7) return HARI[dowOf(b.t)];
      return (n - 1 - i) % 7 === 0 ? String(new Date(b.k + "T00:00:00Z").getUTCDate()) : "";
    });
    return { n, pw, slot, bw, y, ticks, xl };
  });

  // Geser di seluruh area grafik: nilai titik yang disentuh tampil di judul.
  let sel = $state(null);
  let plotEl = $state(null);
  let hideT = null;
  const pickBar = (ev) => { clearTimeout(hideT); const rc = plotEl.getBoundingClientRect(); sel = Math.max(0, Math.min(geo.n - 1, Math.floor(((ev.clientX - rc.left) / geo.pw) * geo.n))); };
  const leave = (ev) => { if (ev.pointerType === "mouse") sel = null; };
  const lift = (ev) => { if (ev.pointerType !== "mouse") { clearTimeout(hideT); hideT = setTimeout(() => (sel = null), 1800); } };
  const sb = $derived(sel != null && bars?.[sel] ? bars[sel] : null);
  const selWhen = $derived(!sb ? "" : range === 1 ? tglK(dkey(sb.t), { weekday: "short", day: "numeric", month: "short" }) + ", " + jam(hourOf(sb.t)) + "–" + jam(hourOf(sb.t) + 1) + (sb.now ? " (berjalan)" : "") :tglK(sb.k, { weekday: "long", day: "numeric", month: "short" }) + (sb.now ? " (berjalan)" : ""));

  // ----- simulasi -----
  // Posisi n bin (Spot, Curve atau Bid-Ask) dibuka berulang di riwayat pool lalu dibiarkan selama `lama` jam (lib/sim.js).
  // Durasi sehari ke atas memakai candle 1 jam selama 30 hari; di bawah itu candle 5 menit selama 7 hari.
  const SIDES = [["Seimbang", "mid"], ["Di bawah", "down"], ["Di atas", "up"]];
  const SHAPES = [["Spot", "spot"], ["Curve", "curve"], ["Bid-Ask", "bidask"]];
  const LAMA = [["30 mnt", 0.5], ["1 jam", 1], ["4 jam", 4], ["1 hari", 24], ["3 hari", 72], ["7 hari", 168]];
  const BIN_PRESET = [10, 35, 69];
  const REBAL = [["Tanpa rebalance", false], ["Rebalance otomatis", true]];
  let simOpen = $state((() => { try { return localStorage.getItem("lh_sim_open") === "1"; } catch (_) { return false; } })());
  const toggleSim = () => { simOpen = !simOpen; try { localStorage.setItem("lh_sim_open", simOpen ? "1" : "0"); } catch (_) {} };
  let side = $state("mid");
  let shape = $state("spot");
  let lama = $state(24);
  let rebal = $state(false);
  let nb = $state(69);
  const nBin = $derived(Math.max(1, Math.min(1400, Math.round(+nb) || 1)));
  const unit = $derived(info?.pro ? "tick" : "bin");
  let amt = $state(curOk() ? "15000000" : "1000");
  // Rupiah: titik = pemisah ribuan, tanpa desimal. Dolar: koma = pemisah ribuan.
  const dep = $derived.by(() => { const v = +String(amt).replace(curOk() ? /\D/g : /[^\d.]/g, ""); return v > 0 ? (curOk() ? v / st.FX.idr : v) : 0; });

  let binLiq = $state(undefined); // undefined = memuat, null = gagal dibaca (pakai fee/TVL rata-rata)
  async function loadLiq() {
    const a = addr;
    try { const v = await getBinLiq(a); if (a === addr) binLiq = v; } catch (_) { if (a === addr) binLiq = null; }
  }
  $effect(() => { void addr; binLiq = undefined; loadLiq(); });

  // Fee pool per jam yang masuk ke LP (dari API sudah tanpa bagian protokol) dan likuiditas per bin tiap jam.
  let fine = $state(null); // { px, fee } per 5 menit, dimuat saat durasi pendek dipilih
  let fineErr = $state(false);
  const short = $derived(lama < 24);
  async function loadFine() {
    const a = addr;
    try {
      const [p, v] = await Promise.all([getOhlcv(a, "5m", 7), getVolHist(a, 7, "5m")]);
      if (a === addr) { fine = { px: fillGaps(p, 300000), fee: new Map(v.map((r) => [r.t, r.fee])) }; fineErr = false; }
    } catch (_) { if (a === addr) fineErr = !fine; }
  }
  $effect(() => { void addr; fine = null; fineErr = false; });
  $effect(() => { void addr; if (short) loadFine(); });
  const lpFee = $derived(hist ? new Map(hist.map((r) => [r.t, r.fee])) : null);
  const liq = $derived(px?.length && hist && info?.bin && binLiq !== undefined
    ? liqSeries({ px, vol: new Map(hist.map((r) => [r.t, r.vol])), bs: info.bin, binLiq })
    : null);
  // Candle, fee, dan likuiditas untuk durasi yang dipilih. Likuiditas candle 5 menit tetap diambil dari jamnya:
  // dihitung langsung dari candle 5 menit hasilnya lebih meleset dari fee posisi asli.
  const feed = $derived.by(() => {
    if (!px || !lpFee || binLiq === undefined) return null;
    if (!short) return { px: fillGaps(px, HR), fee: lpFee, liq: liq && fillLiq(fillGaps(px, HR)), step: 1 };
    return fine && { ...fine, liq: liq && fillLiq(fine.px), step: 1 / 12 };
  });
  function fillLiq(rows) {
    const m = new Map(px.map((x, i) => [x.t, liq[i]]));
    let last = liq[0];
    return rows.map((x) => (last = m.get(Math.floor(x.t / HR) * HR) ?? last));
  }
  const sim = $derived(feed && info?.bin && dep > 0
    ? simulate({ ...feed, bs: info.bin, n: nBin, side, shape, dep, hours: lama, binLiq, tvl: info.tvl, rebal, swapFee: info.swapFee })
    : null);
  // Alasan simulasi tidak bisa dihitung; null selama masih memuat atau kalau hasilnya ada.
  const simWhy = $derived.by(() => {
    if (sim) return null;
    if (!(dep > 0)) return "Isi dulu jumlah setorannya ya.";
    if (histErr) return "Riwayat fee pool gagal dimuat. Coba lagi sebentar.";
    if (short && fineErr) return "Data 5 menit pool ini gagal dimuat. Coba lagi sebentar.";
    if (!px || !hist || !info || binLiq === undefined || (short && !fine)) return null;
    if (!px.length) return "Pool ini belum punya riwayat harga.";
    if (!info.bin) return "Ukuran " + unit + " pool ini belum ketahuan.";
    if (px.length < 24) return `Pool ini baru jalan ${umur(px.length * HR)}. Simulasinya butuh data minimal 24 jam, tunggu bentar lagi ya.`;
    if (px.length < lama) return `Data pool ini baru ${umur(px.length * HR)}, belum cukup buat posisi ${lama / 24} hari. Coba pilih yang lebih pendek.`;
    return "Simulasinya belum bisa jalan di pool ini.";
  });
  const sg = (v) => (v >= 0 ? "+" : "-") + money(Math.abs(v));
  const lamaTxt = (h) => (h < 1 ? Math.round(h * 60) + " mnt" : umur(h * HR));
  const rp = $derived(info?.bin ? rangePct(nBin, side, info.bin) : null);
  // Pilihan simulasi berganti: kotak hasilnya muncul lagi dari buram. Data baru dari server tidak memicunya.
  let statEl = $state(null);
  $effect(() => {
    void side; void shape; void lama; void rebal; void nBin;
    untrack(() => statEl && blurIn(statEl, 4, 320));
  });
  const verdict = $derived(!sim ? null : sim.band?.[0] > 0 && sim.win >= 0.6 ? ["Layak", "var(--pc-success)"] : sim.netDay > 0 ? ["Untung-untungan", "var(--pc-warning)"] : ["Rugi vs hold", "var(--pc-destructive)"]);

  // Cek model ke posisi asli: perkiraan fee 24 jam terakhir posisimu dibanding fee/TVL 24 jam yang tercatat.
  const check = $derived.by(() => {
    if (!pos?.val || !(pos.fpt > 0) || !bins?.length || !lpFee || !px?.length || !(binLiq > 0)) return null;
    const v = pos.val / bins.reduce((s, b) => s + (b.hi - b.lo + 1), 0);
    const cut = Date.now() - DAY;
    let est = 0;
    px.forEach((x, i) => { if (x.t >= cut) est += (lpFee.get(x.t) || 0) * Math.min(1, v / (liq ? liq[i] : binLiq)); });
    const real = (pos.fpt / 100) * pos.val;
    return { est, real };
  });
  // Posisi termuat belakangan setelah reload: baris cek tetap dirender (skeleton) supaya tinggi kartu tidak berubah.
  const chkWait = $derived(!check && (!hasPos ? !st.S.ok.dl : binLiq === undefined || !pos || !bins?.length || !hist || !px));

  // ----- sorotan -----
  const hl = $derived.by(() => {
    if (!pts?.length) return null;
    const tk = dkey(Date.now()), nowH = hourOf(Date.now());
    const hv = Array.from({ length: 24 }, () => []);
    const gv = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => []));
    const cum = new Map();
    for (const p of pts) {
      const h = hourOf(p.t), k = dkey(p.t);
      if (k < dk(30)) continue;
      hv[h].push(p.v);
      gv[dowOf(p.t)][h].push(p.v);
      if (h < nowH) cum.set(k, (cum.get(k) || 0) + p.v);
    }
    // Median, bukan rata-rata: satu lonjakan sesaat tidak membuat jam itu terlihat selalu ramai.
    const hours = hv.map((a) => med(a) ?? 0);
    let pk = 0, pv = -1;
    for (let h = 0; h < 24; h++) { const v = hours[h] + hours[(h + 1) % 24] + hours[(h + 2) % 24]; if (v > pv) { pv = v; pk = h; } }
    // Hari ini dibanding hari-hari sebelumnya sampai jam yang sama (jam berjalan tidak dihitung).
    const prev = [...cum].filter(([k]) => k !== tk && k >= dk(14)).map(([, v]) => v);
    const today = cum.get(tk) || 0, usual = med(prev);
    // 7 hari penuh terakhir dibanding 7 hari sebelumnya.
    const sum = (a, b) => { let s = 0; for (let i = a; i <= b; i++) s += daily.get(dk(i)) || 0; return s; };
    const w1 = sum(1, 7), w0 = sum(8, 14);
    // Rata-rata total harian per hari dalam seminggu (28 hari penuh terakhir).
    const ds = Array.from({ length: 7 }, () => []);
    for (let i = 1; i <= 28; i++) { const k = dk(i); if (daily.has(k)) ds[dowOf(Date.parse(k) - WIB)].push(daily.get(k)); }
    const dows = ds.map((a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0));
    const grid = gv.map((r) => r.map(med));
    // Skala warna dari persentil 5 sampai 95: kontras antar jam jelas, satu jam ekstrem tidak mendominasi.
    const flat = grid.flat().filter((v) => v != null).sort((a, b) => a - b);
    let gMax = 0, gBest = null;
    grid.forEach((r, d) => r.forEach((v, h) => { if (v != null && v > gMax) { gMax = v; gBest = { d, h }; } }));
    return {
      hours, hMax: Math.max(...hours) || 1, pk, pkV: pv / 3,
      today, usual, nowH, w1, w0, dows, dMax: Math.max(...dows) || 1, bd: dows.indexOf(Math.max(...dows)),
      grid, gBest, gMax, gLo: flat[Math.floor((flat.length - 1) * 0.05)] || 0, gCap: flat[Math.floor((flat.length - 1) * 0.95)] || gMax || 1,
    };
  });
  const inWin = (h) => hl && (h - hl.pk + 24) % 24 < 3;
  const chg = (a, b) => (b > 0 ? ((a - b) / b) * 100 : null);

  // ----- sheet heatmap -----
  let sheet = $state(false);
  let cell = $state(null);
  let hovH = $state(null), hovD = $state(null);
  const idxAt = (ev, n) => { const rc = ev.currentTarget.getBoundingClientRect(); return Math.max(0, Math.min(n - 1, Math.floor(((ev.clientX - rc.left) / rc.width) * n))); };
  let gridEl = $state(null);
  function pickCell(ev) {
    const rc = gridEl.getBoundingClientRect();
    const h = Math.max(0, Math.min(23, Math.floor(((ev.clientX - rc.left) / rc.width) * 24)));
    const d = Math.max(0, Math.min(6, Math.floor(((ev.clientY - rc.top) / rc.height) * 7)));
    cell = { d, h, v: hl.grid[d][h] };
  }
  $effect(() => {
    if (!sheet) return;
    const onKey = (e) => { if (e.key === "Escape") sheet = false; };
    addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  });
</script>

{#snippet cmpBars(items)}
  {@const mx = Math.max(...items.map((x) => x[1])) || 1}
  <div class="cb">
    {#each items as [l, v, c]}
      <div><span>{l}</span><b class="num">{usd(v)}</b><i class="mo-gx" style="width:{Math.max(2, (v / mx) * 100)}%;background:{c}"></i></div>
    {/each}
  </div>
{/snippet}

<div class="rk-sec"><span>Simulasi</span></div>
<div class="rk-ls sim">
  <button type="button" class="rk-r sr" onclick={toggleSim} aria-expanded={simOpen} aria-controls="sim-body">
    <i class="ra" style="color:{verdict ? verdict[1] : 'var(--pc-text-3)'}" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V5M4 19h16M8 15l4-5 3 3 5-6"/></svg></i>
    <span class="m">
      <b>Simulasi LP</b>
      <small><span class:sk={!verdict && !simWhy} style:color={verdict?.[1]}><Swap text={verdict ? verdict[0] : simWhy ? "Belum bisa dihitung" : "Memuat simulasi"} /></span> · {nBin} {unit}</small>
    </span>
    <span class="v num"><span class="rk-pill {sim ? (sim.netDay >= 0 ? 'up' : 'dn') : ''}" class:sk={!sim && !simWhy}><Roll pop value={sim ? (sim.netDay >= 0 ? "+" : "-") + money(Math.abs(sim.netDay)) : simWhy ? "--" : "+$0.00"} /></span><small>per hari</small></span>
    <span class="chev" class:open={simOpen} aria-hidden="true">›</span>
  </button>
  {#if simOpen}
    <div class="pad sb" id="sim-body" data-mo transition:fold>
      <label class="amt"><span>Setoran</span><i>{curOk() ? "Rp" : "$"}</i>
        <input type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" aria-label="Jumlah setoran" style:width="{Math.max(1, String(amt).length) + 0.6}ch" bind:value={amt} onfocus={(e) => e.currentTarget.select()} /></label>
      <div class="bins">
        <span>Jumlah {unit}</span>
        <div class="stp">
          <button type="button" aria-label={"Kurangi " + unit} onclick={() => (nb = Math.max(1, nBin - 1))}>−</button>
          <input type="text" inputmode="numeric" aria-label={"Jumlah " + unit} bind:value={nb} onfocus={(e) => e.currentTarget.select()} onblur={() => (nb = nBin)} />
          <button type="button" aria-label={"Tambah " + unit} onclick={() => (nb = Math.min(1400, nBin + 1))}>+</button>
        </div>
      </div>
      <div class="presets">{#each BIN_PRESET as b}<button type="button" class:on={nBin === b} onclick={() => (nb = b)}>{b} {unit}</button>{/each}
        <small class="num" class:sk={!rp}>{rp ? (rp[0] < 0 ? "−" : "+") + fmt(Math.abs(rp[0]), 1) + "% s/d " + (rp[1] < 0 ? "−" : "+") + fmt(Math.abs(rp[1]), 1) + "%" : "−00.0% s/d +00.0%"}</small></div>
      <Pills label="Bentuk" items={SHAPES} value={shape} onpick={(v) => (shape = v)} />
      <Pills label="Sisi range" items={SIDES} value={side} onpick={(v) => (side = v)} />
      <Pills label="Lama posisi" items={LAMA} value={lama} onpick={(v) => (lama = v)} />
      <Pills label="Rebalance" items={REBAL} value={rebal} onpick={(v) => (rebal = v)} />

      <!-- Pesan menimpa area hasil yang tetap dirender tersembunyi, supaya tinggi kartu tidak berubah. -->
      <div class="res" class:off={simWhy}>
      {#if simWhy}<p class="why mo-pop" aria-live="polite">{simWhy}</p>{/if}
      <div class="hd" aria-live="polite">
        <span class="lb">Hasil bersih per hari</span>
        <b class="num" class:sk={!sim} style:color={sim ? (sim.netDay >= 0 ? "var(--pc-success)" : "var(--pc-destructive)") : null}><Roll pop value={sim ? (sim.netDay >= 0 ? "+" : "-") + money(Math.abs(sim.netDay)) : "+$00.00"} /></b>
        <span class="dt" class:sk={!sim}>{sim ? (sim.band ? "kisaran " + sg(sim.band[0]) + " s/d " + sg(sim.band[1]) : "datanya belum cukup buat kisaran") : "kisaran +$00.00 s/d +$00.00"}</span>
        <span class="dt" class:sk={!sim}>{sim ? "menang dari hold di " + fmt(sim.win * 100, 0) + "% percobaan" : "menang dari hold di 00% percobaan"}</span>
      </div>
      <div class="st" bind:this={statEl}>
        <div><span>Fee</span><b class="num" class:sk={!sim} use:marquee>{sim ? money(sim.feeDay) : "$00.00"}</b><small>per hari</small></div>
        <div><span>Rugi harga vs hold</span><b class="num" class:sk={!sim} use:marquee>{sim ? (sim.ilDay < 0 ? "-" : "+") + money(Math.abs(sim.ilDay)) : "-$00.00"}</b><small>per hari</small></div>
        <div><span>Waktu dalam range</span><b class="num" class:sk={!sim} use:marquee>{sim ? fmt(sim.inRange * 100, 0) + "%" : "00%"}</b><small class:sk={!sim}>{sim ? (sim.exited >= 0.1 && sim.exitMed ? "keluar ±" + lamaTxt(sim.exitMed) : "jarang keluar") : "keluar ±0 jam"}</small></div>
        {#if rebal}
          <div><span>Rebalance per hari</span><b class="num" class:sk={!sim} use:marquee>{sim ? fmt(sim.rbDay, 1) + "×" : "0.0×"}</b><small class:sk={!sim}>{sim ? "biaya swap -" + money(sim.costDay) : "biaya swap -$0.00"}</small></div>
        {:else}
          <div><span>Keluar range</span><b class="num" class:sk={!sim} use:marquee>{sim ? fmt(sim.exited * 100, 0) + "%" : "00%"}</b><small class:sk={!sim}>{sim ? "↓ " + fmt(sim.down * 100, 0) + "% · ↑ " + fmt(sim.up * 100, 0) + "%" : "↓ 00% · ↑ 00%"}</small></div>
        {/if}
      </div>
      </div>
      <p class="chk"><span class:sk={chkWait}>{#if check}Di posisimu, simulasi nebak fee 24 jam terakhir <b class="num">{money(check.est)}</b>. Aslinya <b class="num">{money(check.real)}</b>.{:else if chkWait}Di posisimu, simulasi nebak fee 24 jam terakhir $00.00. Aslinya $00.00.{:else if hasPos}Fee asli posisimu belum bisa dibandingin sama simulasi.{:else}Kalau kamu punya posisi di pool ini, fee aslinya bakal dibandingin sama tebakan simulasi di sini.{/if}</span></p>
      <p class="info"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.01"/></svg><span>Dari harga{sim && !liq ? " dan fee pool" : ", fee, dan likuiditas pool"} per {short ? "5 menit selama 7" : "jam selama 30"} hari terakhir. Angka per hari menganggap posisi dibuka lagi terus tanpa biaya. Hasil nyata bisa di luar kisaran.</span></p>
    </div>
  {/if}
</div>

<div class="rk-sec"><span>Aktivitas pool</span></div>
<div class="rk-gd" data-mo use:late><div class="rk-t full ck">
  <Pills label="Metrik" items={MET} value={met} onpick={(v) => { sel = null; metPick = v; }} />

  {#if geo}
    <div class="hd" aria-live="polite">
      <span class="lb"><Swap still={!!sb} text={sb ? MET_L[met] : "Total · " + MET_L[met]} /></span>
      <b class="num"><Roll pop still={!!sb} value={usd(sb ? sb.v : total)} /></b>
      <span class="dt"><Swap still={!!sb} text={sb ? selWhen : span} /></span>
    </div>
    <div class="plot" bind:clientWidth={cw}>
      <svg width={cw} height={CH + XB} role="img" aria-label="{MET_L[met]} {span}, total {usd(total)}" bind:this={plotEl} style="touch-action:pan-y"
        onpointerdown={pickBar} onpointermove={pickBar} onpointerleave={leave} onpointerup={lift} onpointercancel={lift}>
        {#each geo.ticks as v}
          <line class="mo-gx" x1="0" x2={geo.pw} y1={geo.y(v)} y2={geo.y(v)} stroke="#38383A" stroke-width="1" stroke-dasharray={v ? "2 3" : null} />
          <text x={geo.pw + 6} y={geo.y(v) + 4} class="ax">{axl(v)}</text>
        {/each}
        {#key met + range}{#each bars as b, i}
          {@const h = Math.max(b.v > 0 || b.now ? 2 : 0, CH - geo.y(b.v))}
          <rect class="ab mo-gy" style:--b={i / geo.n} x={i * geo.slot + (geo.slot - geo.bw) / 2} y={CH - h} width={geo.bw} height={h} rx={Math.min(4, geo.bw / 2)} fill={col}
            opacity={sel == null ? (b.now ? 0.45 : 1) : sel === i ? 1 : 0.3} />
          {#if geo.xl[i]}<text x={i * geo.slot + geo.slot / 2} y={CH + 16} class="ax" text-anchor="middle">{geo.xl[i]}</text>{/if}
        {/each}{/key}
        {#if sel != null}
          <line class="mo-glide mo-fade" style:transform="translateX({sel * geo.slot + geo.slot / 2}px)" x1="0" x2="0" y1="0" y2={CH} stroke="#A1A1A6" stroke-width="1" />
        {/if}
      </svg>
    </div>
  {:else if histErr}
    <div class="fail"><button class="btn g" type="button" onclick={loadHist}>Coba lagi</button></div>
  {:else}
    <div class="hd" aria-busy="true"><span class="lb sk">Total volume</span><b class="sk">$000.0K</b><span class="dt sk">12 Des – 18 Des</span></div>
    <div class="sk-box" style="height:{CH + XB}px"></div>
  {/if}
  <Pills label="Rentang" items={RANGES} value={range} onpick={(v) => { sel = null; range = v; }} />
</div></div>

{#if hl}
  <div class="rk-sec"><span>Sorotan</span></div>
  <div class="rk-gd" data-mo="pop" use:late>
    <button type="button" class="rk-t full" onclick={() => { cell = null; sheet = true; }}>
      <small>Jam ramai<span class="chev" aria-hidden="true">›</span></small>
      <b class="num">{hovH != null ? jam(hovH) + "–" + jam(hovH + 1) : jam(hl.pk) + "–" + jam(hl.pk + 3)} WIB</b>
      <em class="num">±{usd(hovH != null ? hl.hours[hovH] : hl.pkV)} per jam</em>
      <svg class="mini" viewBox="0 0 240 44" preserveAspectRatio="none" aria-hidden="true"
        onpointermove={(e) => { if (e.pointerType === "mouse") hovH = idxAt(e, 24); }} onpointerleave={() => (hovH = null)}>
        {#each hl.hours as v, h}
          {@const bh = Math.max(1.5, (v / hl.hMax) * 42)}
          <rect class="mo-gy" style:--b={h / 24} x={h * 10 + 1.5} y={44 - bh} width="7" height={bh} rx="1.5" fill={hovH != null ? (hovH === h ? col : "#48484A") : inWin(h) ? col : "#48484A"} />
        {/each}
        <rect x="0" y="0" width="240" height="44" fill="transparent" />
      </svg>
      <span class="mx"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></span>
    </button>

    {#if hl.usual > 0 && hl.nowH > 0}
      {@const c = chg(hl.today, hl.usual)}
      <div class="rk-t">
        <small>Hari ini</small>
        <b class="num {Math.abs(c) < 5 ? '' : c > 0 ? 'up' : 'dn'}">{Math.abs(c) < 5 ? "Normal" : (c > 0 ? "+" : "−") + fmt(Math.abs(c), 0) + "%"}</b>
        <em class="num">s/d jam {jam(hl.nowH)}</em>
        {@render cmpBars([["Hari ini", hl.today, col], ["Biasanya", hl.usual, "#636366"]])}
      </div>
    {/if}

    {#if hl.w0 > 0}
      {@const c = chg(hl.w1, hl.w0)}
      <div class="rk-t">
        <small>Tren mingguan</small>
        <b class="num {Math.abs(c) < 5 ? '' : c > 0 ? 'up' : 'dn'}">{Math.abs(c) < 5 ? "Stabil" : (c > 0 ? "+" : "−") + fmt(Math.abs(c), 0) + "%"}</b>
        <em>vs minggu lalu</em>
        {@render cmpBars([["7 hari", hl.w1, col], ["Sebelumnya", hl.w0, "#636366"]])}
      </div>
    {/if}

    {#if hl.dows.some((v) => v > 0)}
      <div class="rk-t full">
        <small>Hari tersibuk</small>
        <b>{HARI_L[hovD ?? hl.bd]}</b>
        <em class="num">rata-rata {usd(hl.dows[hovD ?? hl.bd])}</em>
        <div class="wk" role="presentation" onpointerdown={(e) => (hovD = idxAt(e, 7))} onpointermove={(e) => { if (e.pointerType === "mouse" || e.buttons) hovD = idxAt(e, 7); }}
          onpointerleave={(e) => { if (e.pointerType === "mouse") hovD = null; }}>
          {#each hl.dows as v, d}
            <div><i class="mo-gy" style="--b:{d / 7};height:{Math.max(3, (v / hl.dMax) * 40)}px;background:{(hovD ?? hl.bd) === d ? col : '#48484A'}"></i><span>{HARI[d]}</span></div>
          {/each}
        </div>
      </div>
    {/if}
  </div>
{/if}

<!-- Statistik posisi di bawah: datanya datang belakangan, jadi tidak menggeser bagian di atasnya. -->
{#if hasPos}
  <div class="rk-sec"><span>Posisi kamu</span><b class="num {pos && poolFpt && pos.fpt > 0 ? (pos.fpt >= poolFpt ? 'up' : 'dn') : ''}"><span class:sk={!pos}>{pos && poolFpt && pos.fpt > 0 ? fmt(pos.fpt / poolFpt, 1) + "× pool" : pos ? "" : "0.0× pool"}</span></b></div>
  <div class="rk-gd" data-mo="side" aria-busy={!pos} use:late>
    <div class="rk-t"><small>Fee terkumpul</small><b class="num"><span class:sk={!pos}>{pos ? money(pos.fee) : "$00.00"}</span></b><em class="num"><span class:sk={!pos}>{pos ? fmt(pos.feeSol, 4) : "0.0000"} SOL</span></em></div>
    <div class="rk-t"><small>Per hari</small><b class="num"><span class:sk={!pos}>{pos ? money(pos.fee / Math.max(age / DAY, 1 / 24)) : "$00.00"}</span></b><em><span class:sk={!pos}>selama {pos ? umur(age) : "0 hari"}</span></em></div>
    <div class="rk-t"><small>Fee/TVL 24 jam</small><b class="num"><span class:sk={!pos}>{pos ? pct(pos.fpt) : "0.00%"}</span></b><em class="num">{pos && poolFpt ? "pool " + pct(poolFpt) : "\u00a0"}</em></div>
    <div class="rk-t"><small>Porsi fee pool</small><b class="num"><span class:sk={!pos}>{pos && share != null ? pct(share * 100) : pos ? "--" : "0.00%"}</span></b><em>dari semua LP</em></div>
  </div>
{/if}

{#if sheet && hl}
  <div class="scrim" transition:fade={{ duration: 200 }} onclick={() => (sheet = false)} aria-hidden="true"></div>
  <div class="sh" role="dialog" aria-modal="true" aria-label="Hari dan jam" in:rise out:rise={{ duration: 240 }}>
    <div class="shh"><span></span><b>Hari × jam</b><button type="button" onclick={() => (sheet = false)}>Selesai</button></div>
    <div class="shb">
      <div class="hd">
        <span class="lb">{MET_L[met]} · median per jam</span>
        {#if cell}<b class="num mo-fade">{cell.v == null ? "--" : usd(cell.v)}</b><span class="dt">{HARI_L[cell.d]}, {jam(cell.h)}–{jam(cell.h + 1)} WIB</span>
        {:else if hl.gBest}<b class="num"><Roll pop value={usd(hl.gMax)} /></b><span class="dt">Tersibuk: {HARI_L[hl.gBest.d]}, {jam(hl.gBest.h)} WIB</span>{/if}
      </div>
      <div class="hm">
        <div class="hy">{#each HARI as d}<span>{d}</span>{/each}</div>
        <div class="hg" bind:this={gridEl} role="img" aria-label="Peta panas {MET_L[met]} per hari dan jam" style="touch-action:none"
          onpointerdown={pickCell} onpointermove={(e) => { if (e.pointerType === "mouse" || e.buttons) pickCell(e); }}>
          {#each hl.grid as r, d}
            {#each r as v, h}
              <i class="mo-cell" class:on={cell && cell.d === d && cell.h === h}
                style="--b:{(d + h) / 30};background:{v == null ? 'var(--pc-surface-2)' : col};opacity:{v == null ? 0.6 : 0.12 + 0.88 * Math.max(0, Math.min(1, (v - hl.gLo) / (hl.gCap - hl.gLo || 1)))}"></i>
            {/each}
          {/each}
        </div>
      </div>
      <div class="hx"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
      <div class="lg"><span>Sepi</span>{#each [0.1, 0.33, 0.55, 0.78, 1] as o}<i style="background:{col};opacity:{o}"></i>{/each}<span>Ramai</span></div>
    </div>
  </div>
{/if}

<style>
  .st { display: grid; grid-template-columns: 1fr 1fr; gap: 14px 12px; }
  .st div { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .st span { font-size: 13px; color: var(--pc-text-2); }
  .st b { font-size: 22px; font-weight: 700; letter-spacing: -.3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .st small { font-size: 12px; color: var(--pc-text-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  /* simulasi */
  .sim { overflow: hidden; }
  .sr { width: 100%; border: 0; font: inherit; color: var(--pc-text); text-align: left; -webkit-tap-highlight-color: transparent; }
  .sr .ra svg { display: block; }
  .sim .st > div { padding: 10px 12px; border-radius: 12px; background: var(--pc-surface-2); }
  .sim .st { gap: 8px; }
  .sim .st b { font-size: 19px; }
  .chev { display: inline-block; transition: transform .3s var(--mo-spring), translate .25s var(--mo-out); }
  .chev.open { transform: rotate(90deg); }
  .sb { display: flex; flex-direction: column; gap: 14px; box-shadow: inset 0 .5px 0 var(--pc-separator); }
  .amt, .bins { display: flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 12px; border-radius: 10px; background: var(--pc-surface-2); }
  .amt span, .bins > span { font-size: 15px; color: var(--pc-text-2); margin-right: auto; }
  .amt i { font-style: normal; font-size: 17px; color: var(--pc-text-2); }
  /* 17px: di bawah 16px Safari iOS memperbesar halaman saat input difokus. */
  .amt input, .stp input { min-width: 0; background: none; border: 0; outline: 0; padding: 0; color: var(--pc-text); font: inherit; font-size: 17px; font-weight: 600; font-variant-numeric: tabular-nums; -webkit-appearance: none; appearance: none; }
  .amt input { max-width: 60%; text-align: right; }
  .bins { padding-right: 4px; }
  .stp { display: flex; align-items: center; }
  .stp input { width: 3.2em; text-align: center; }
  .stp button { width: 40px; height: 36px; border: 0; border-radius: 8px; background: var(--pc-surface-3); color: var(--pc-text); font-size: 20px; line-height: 1; }
  .presets { display: flex; align-items: center; gap: 6px; flex-wrap: nowrap; margin-top: -6px; }
  .presets button { min-height: 32px; padding: 0 12px; border: 0; border-radius: 99px; background: var(--pc-surface-2); color: var(--pc-text-2); font: inherit; font-size: 13px; font-weight: 600; white-space: nowrap; }
  .presets button.on { background: var(--pc-primary-fill); color: #fff; }
  .presets small { margin-left: auto; font-size: 12px; color: var(--pc-text-2); white-space: nowrap; }
  .res { position: relative; display: flex; flex-direction: column; gap: 14px; }
  .res.off > :not(.why) { visibility: hidden; }
  .why { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; text-align: center; text-wrap: balance; margin: 0; padding: 16px 24px; border-radius: 10px; background: var(--pc-surface-2); font-size: 14px; line-height: 1.4; color: var(--pc-text-2); }
  .chk { margin: 0; font-size: 13px; line-height: 1.4; color: var(--pc-text-2); min-height: 2.8em; }
  .chk b { color: var(--pc-text); font-weight: 600; }
  .info { display: flex; gap: 8px; margin: 0; padding: 10px 12px; border-radius: 10px; background: var(--pc-surface-2); font-size: 12px; line-height: 1.4; color: var(--pc-text-2); }
  .info svg { flex: none; width: 15px; height: 15px; margin-top: 1px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }

  /* judul grafik gaya Health: label kecil, angka besar, rentang */
  .ck { gap: 10px; padding: 10px 12px; }
  .hd { display: flex; flex-direction: column; align-items: flex-start; gap: 1px; min-height: 64px; }
  .hd .lb { font-size: 12px; color: var(--pc-text-2); }
  .hd b { font-size: 30px; line-height: 36px; height: 36px; margin: 0; overflow: visible; font-weight: 700; letter-spacing: -.6px; }
  .hd .dt { white-space: nowrap; font-size: 13px; color: var(--pc-text-2); }
  .plot { width: 100%; }
  .ab { transition: opacity .15s; }
  .plot svg { display: block; cursor: crosshair; user-select: none; -webkit-user-select: none; }
  .plot :global(.ax) { font-size: 11px; fill: var(--pc-text-3); font-variant-numeric: tabular-nums; }
  .fail { display: grid; place-items: center; min-height: 120px; }
  .fail .btn { width: auto; margin: 0; padding: 10px 18px; }

  /* sorotan */
  button.rk-t { border: 0; text-align: left; font: inherit; width: 100%; }
  .mini { width: 100%; height: 44px; display: block; margin-top: 8px; }
  .mx, .hx { display: flex; justify-content: space-between; font-size: 11px; color: var(--pc-text-3); margin-top: 2px; font-variant-numeric: tabular-nums; }
  .cb { display: flex; flex-direction: column; gap: 6px; margin-top: auto; padding-top: 8px; }
  .cb div { display: grid; grid-template-columns: minmax(0, 1fr) auto; row-gap: 3px; column-gap: 6px; }
  .cb span { font-size: 11px; line-height: 14px; color: var(--pc-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .cb b { font-size: 12px; line-height: 14px; height: auto; margin: 0; font-weight: 600; }
  .cb i { grid-column: 1 / -1; height: 6px; border-radius: 3px; }
  .wk { display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; align-items: end; margin-top: 8px; }
  .wk div { display: flex; flex-direction: column; align-items: center; gap: 5px; }
  .wk i { width: 100%; max-width: 26px; border-radius: 4px; transition: background-color .2s; }
  .wk span { font-size: 11px; color: var(--pc-text-3); }

  /* sheet heatmap */
  .scrim { position: fixed; inset: 0; background: var(--pc-scrim); z-index: 69; }
  .sh { position: fixed; left: 50%; bottom: 0; transform: translateX(-50%); width: 100%; max-width: 480px; max-height: 90dvh; z-index: 70; background: var(--pc-surface-1); border-radius: 14px 14px 0 0; box-shadow: var(--pc-shadow-sheet); display: flex; flex-direction: column; }
  .shh { display: flex; align-items: center; justify-content: space-between; padding: 10px 16px; min-height: 44px; }
  .shh span { width: 72px; }
  .shh b { font-size: 17px; font-weight: 600; }
  .shh button { width: 72px; background: none; border: 0; color: var(--pc-primary); font-size: 17px; font-weight: 600; text-align: right; padding: 8px 0; }
  .shb { overflow-y: auto; padding: 4px 16px calc(28px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 12px; }
  .hm { display: flex; gap: 8px; }
  .hy { display: grid; grid-template-rows: repeat(7, 34px); gap: 3px; font-size: 12px; color: var(--pc-text-2); align-items: center; }
  .hg { flex: 1; min-width: 0; display: grid; grid-template-columns: repeat(24, 1fr); grid-template-rows: repeat(7, 34px); gap: 3px 1.5px; cursor: crosshair; user-select: none; -webkit-user-select: none; }
  .hg i { border-radius: 3px; }
  .hg i.on { opacity: 1 !important; box-shadow: inset 0 0 0 2px var(--pc-text); }
  .shb .hx { margin: -6px 0 0 34px; }
  .lg { display: flex; align-items: center; gap: 4px; font-size: 12px; color: var(--pc-text-3); align-self: center; }
  .lg i { width: 18px; height: 10px; border-radius: 2px; }
  .lg span { margin: 0 4px; }
</style>
