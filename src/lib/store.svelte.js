// State aplikasi (satu sumber) dan semua pengambilan data. Port dari logika script index.html lama.
import { rawBins, accGetter, binArrayPda, decodeBin, arrIdx, lbPairActive, BIN_SLOTS } from "./dlmmbins.js";
import { PROAPI, proPool, proRow, proBins, proTok } from "./dlmmpro.js";
import { ACCS, RPCS, USDC_MINT, WSOL, POS_RENT, calcPartners, pendingDep, partnerHistory, fmt, wibToday, tgl } from "./logic.js";

const ls = {
  get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (_) {} },
  del(k) { try { localStorage.removeItem(k); } catch (_) {} },
};

// Pilihan periode riwayat posisi (jumlah hari terakhir, termasuk hari ini). Dipakai kartu Beranda dan drawer.
export const CL_RANGES = [["7H", 7, "7 hari"], ["2M", 14, "2 minggu"], ["3M", 21, "3 minggu"], ["1B", 30, "1 bulan"], ["2B", 60, "2 bulan"], ["3B", 90, "3 bulan"]];

export const st = $state({
  accId: ACCS[ls.get("lh_acc")] ? ls.get("lh_acc") : "pasti",
  cur: ls.get("lh_cur") === "IDR" ? "IDR" : "USD",
  hide: ls.get("lh_hide") === "1",
  hist: [],
  intra: [],
  T: null,
  rows: [],
  last: null,
  loaded: false,
  tried: false,
  bootErr: false,
  S: { price: null, prev: null, bal: {}, ws: {}, usdc: {}, dl: {}, life: {}, ok: { price: false, rpc: false, dl: false }, t: { price: 0, rpc: 0, dl: 0 } },
  FX: { idr: null, src: "", at: 0 },
  cl: { list: null, days: CL_RANGES.some((x) => x[1] === +ls.get("lh_clrange")) ? +ls.get("lh_clrange") : 7, custom: (() => { try { const c = JSON.parse(ls.get("lh_clcustom")); return /^\d{4}-\d\d-\d\d$/.test(c?.a) && /^\d{4}-\d\d-\d\d$/.test(c?.b) ? c : null; } catch (_) { return null; } })(), cut: 0, t: 0, busy: false, err: false }, // riwayat posisi tertutup (getClosed)
  prefill: null, // data koreksi dari Riwayat, dibaca form Input
  txAct: null, // aksi ubah/hapus transaksi dari drawer, dibaca form Input: { type, i }
  ic: {}, // ikon token per mint (loadIcons)
  recent: (() => { try { const r = JSON.parse(ls.get("lh_pools_recent")); return Array.isArray(r) ? r : []; } catch (_) { return []; } })(), // pool terakhir dibuka (openPool)
  pm: {}, // nama token pool yang bukan posisi aktif (alamat -> { x, y }), untuk judul halaman grafik
});

export const acc = () => ACCS[st.accId];
export const wallets = () => acc().wallets;
export const setCurrency = (c) => { st.cur = c; ls.set("lh_cur", c); };
export const toggleHide = () => { st.hide = !st.hide; ls.set("lh_hide", st.hide ? "1" : "0"); };
export const mask = (s) => (st.hide ? "••••" : s);
export const pinSaved =() => ls.get("lh_pin") || "";
export const rememberPin = (p) => ls.set("lh_pin", p);
export const forgetPin = () => ls.del("lh_pin");

// ---------- format uang (USD atau Rupiah) ----------
export const curOk = () => st.cur === "IDR" && st.FX.idr > 0;
export const curName = () => (curOk() ? "IDR" : "USD");
export const money = (n, d = 2) => (curOk() ? (n < 0 ? "-Rp " : "Rp ") + (Math.abs(n) * st.FX.idr).toLocaleString("id-ID", { maximumFractionDigits: 0 }) : (n < 0 ? "-$" : "$") + fmt(Math.abs(n), d));
export const compact = (n, d = 2) => (curOk() ? (n < 0 ? "-Rp " : "Rp ") + new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: d }).format(Math.abs(n) * st.FX.idr) : money(n, d));
export const csgn = (n) => (n >= 0 ? "+" : "-") + compact(Math.abs(n));
export const usd = (n) => money(n);
export const sgn = (n) => (n >= 0 ? "+" : "-") + money(Math.abs(n));
export const sSgn = (v) => (v >= 0 ? "+" : "-") + fmt(Math.abs(v), 4) + " SOL";

// ---------- data dasar ----------
export function rebuild() {
  st.rows = st.hist.map((x) => ({ ...x })).sort((a, b) => (a.d < b.d ? -1 : 1));
  st.last = st.rows[st.rows.length - 1];
}
// Setoran/penarikan yang belum terhitung di baris laporan sebelum tanggal d (lihat pendingDep).
export const depFor = (d) => (st.T ? pendingDep(st.rows, st.T.rows, d) : 0);

// Setoran/penarikan menurut tanggal transaksinya sendiri (untuk tampilan). null kalau buku transaksi belum dimuat.
export const trxOn = (d) => (st.T ? st.T.rows.filter((r) => r.d === d && r.tipe !== "Awal").reduce((t, r) => t + r.usd, 0) : null);

async function jget(u, opt) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 8000);
  try { const r = await fetch(u, { ...opt, signal: c.signal }); if (!r.ok) throw r.status; return await r.json(); }
  finally { clearTimeout(t); }
}

export async function getPrice() {
  const S = st.S;
  const src = [
    async () => (await jget("https://lite-api.jup.ag/price/v3?ids=" + WSOL))[WSOL].usdPrice,
    async () => +(await jget("https://api.coinbase.com/v2/prices/SOL-USD/spot")).data.amount,
    async () => (await jget("https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd")).solana.usd,
  ];
  for (const s of src) {
    try {
      const p = await s();
      if (p > 0) { if (S.price != null) S.prev = S.price; S.price = p; S.ok.price = true; S.t.price = Date.now(); return; }
    } catch (e) {}
  }
  S.ok.price = false;
}

async function rpc(method, params) {
  for (const u of RPCS) {
    try {
      const j = await jget(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
      if (j.result !== undefined) return j.result;
    } catch (e) {}
  }
  throw new Error("rpc");
}

async function tokenAccts(a) {
  const r = await rpc("getTokenAccountsByOwner", [a, { programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA" }, { encoding: "jsonParsed" }]);
  let ws = 0, us = 0;
  for (const x of r.value || []) {
    const i = x.account.data.parsed.info, v = +(i.tokenAmount.uiAmount || 0);
    if (i.mint === WSOL) ws += v; else if (i.mint === USDC_MINT) us += v;
  }
  return { ws, us };
}

export async function getBal() {
  const S = st.S;
  try {
    await Promise.all(wallets().map(async (w) => {
      const r = await rpc("getBalance", [w.a, { commitment: "confirmed" }]);
      let ws = 0, us = S.usdc[w.a] || 0;
      try { const t = await tokenAccts(w.a); ws = t.ws; us = t.us; }
      catch (_) {
        for (const t of w.ws) { try { const b = await rpc("getAccountInfo", [t, { encoding: "jsonParsed", commitment: "confirmed" }]); ws += +(b.value.data.parsed.info.tokenAmount.uiAmount || 0); } catch (_) {} }
        try { const j = await jget("https://lite-api.jup.ag/ultra/v1/balances/" + w.a); us = +(j[USDC_MINT]?.uiAmount || 0); } catch (_) {}
      }
      S.bal[w.a] = r.value / 1e9 + ws; S.ws[w.a] = ws; S.usdc[w.a] = us;
    }));
    S.ok.rpc = true; S.t.rpc = Date.now();
  } catch (e) { S.ok.rpc = false; }
}

// Alamat akun posisi dari baris API Meteora (nama field belum pasti, jadi dicoba beberapa).
const posAddr = (x) => [x.positionAddress, x.position, x.address, x.position_address, x.pubkey].find((v) => typeof v === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v)) || null;

// Rent akun posisi DLMM (lamports di akun posisi, kembali ke wallet saat posisi ditutup).
// Dibaca langsung dari chain; posisi yang alamatnya tidak terbaca pakai estimasi POS_RENT.
async function posRent(addrs, n) {
  let sum = 0, got = 0;
  await Promise.all(addrs.map(async (a) => {
    try { const r = await rpc("getAccountInfo", [a, { encoding: "base64", dataSlice: { offset: 0, length: 0 }, commitment: "confirmed" }]); if (r.value) { sum += r.value.lamports / 1e9; got++; } } catch (_) {}
  }));
  return sum + Math.max(0, n - got) * POS_RENT;
}

// Ubah isi mentah per bin ke nilai SOL. Desimal token tidak diketahui, jadi skala diambil dari total API
// (harus pangkat 10); kalau tidak cocok, data on-chain dianggap salah baca dan tidak dipakai.
function binValues(raw, q) {
  if (!raw || q.act == null || q.px == null) return null;
  const t = q.tok, ids = Object.keys(raw).map(Number);
  if (!ids.length) return null;
  const sx = ids.reduce((a, i) => a + Number(raw[i].x), 0), sy = ids.reduce((a, i) => a + Number(raw[i].y), 0);
  const scale = (ui, rw) => {
    if (!rw) return ui > 1e-9 ? NaN : 1;
    const k = ui / rw, e = Math.log10(k);
    return Math.abs(e - Math.round(e)) < 0.01 ? Math.pow(10, Math.round(e)) : NaN;
  };
  const kx = scale(t.x, sx), ky = scale(t.y, sy);
  if (!isFinite(kx) || !isFinite(ky)) return null;
  const fy = t.y > 0 ? t.ys / t.y : q.y === "SOL" ? 1 : null; // nilai 1 token Y dalam SOL
  const fx0 = t.x > 0 ? t.xs / t.x : 0; // cadangan: nilai rata-rata 1 token X dalam SOL
  const r = {};
  for (const i of ids) {
    const x = Number(raw[i].x) * kx, y = Number(raw[i].y) * ky;
    const px = q.px * Math.pow(1 + (q.bin || 0) / 10000, i - q.act);
    r[i] = { x: fy != null ? x * px * fy : x * fx0, y: fy != null ? y * fy : y };
  }
  return r;
}

// Sebaran bin posisi terbuka per pool (range bawah/atas + active bin). Gagal = visual bin tidak tampil, data lain tetap jalan.
async function getBins(q) {
  try {
    const j = await jget("https://dlmm.datapi.meteora.ag/positions/" + q.addr + "/pnl?user=" + q.w + "&status=open&page_size=50");
    q.pk = (j.positions || []).filter((x) => !x.isClosed).map(posAddr).filter(Boolean);
    const ps = (j.positions || []).filter((x) => !x.isClosed && x.lowerBinId != null && x.upperBinId != null);
    if (!ps.length) return;
    q.act = ps[0].poolActiveBinId ?? null;
    q.px = ps[0].poolActivePrice != null ? +ps[0].poolActivePrice : null;
    q.bins = ps.map((x) => ({ lo: x.lowerBinId, hi: x.upperBinId, out: !!x.isOutOfRange, minP: +x.minPrice, maxP: +x.maxPrice }));
    // Jumlah per token (likuiditas dan fee belum klaim), dijumlahkan dari semua posisi terbuka di pool ini.
    const sum = (k, f) => ps.reduce((t, x) => t + (+(x.unrealizedPnl?.[k]?.[f]) || 0), 0);
    const got = ps.some((x) => x.unrealizedPnl?.balanceTokenX || x.unrealizedPnl?.balanceTokenY);
    q.tok = got ? {
      x: sum("balanceTokenX", "amount"), xs: sum("balanceTokenX", "amountSol"),
      y: sum("balanceTokenY", "amount"), ys: sum("balanceTokenY", "amountSol"),
      fx: sum("unclaimedFeeTokenX", "amount"), fxs: sum("unclaimedFeeTokenX", "amountSol"),
      fy: sum("unclaimedFeeTokenY", "amount"), fys: sum("unclaimedFeeTokenY", "amountSol"),
    } : null;
    // Isi asli per bin dari on-chain (paling cepat tiap 45 detik). Gagal atau tidak cocok = grafik pakai perkiraan.
    if (q.tok && q.pk?.length && Date.now() - (q.lqT || 0) > 45000) {
      q.lqT = Date.now();
      try { q.lq = binValues(await rawBins(q.pk, accGetter(rpc)), q); } catch (_) { q.lq = null; }
    }
  } catch (_) {}
  finally { q.done = true; }
}

async function proPages(path) {
  const out = [];
  for (let page = 1; page <= 20; page++) {
    const j = await dget(PROAPI + path + (path.includes("?") ? "&" : "?") + "page_size=100&page=" + page);
    const rows = j.data || [];
    out.push(...rows);
    if (!rows.length || page >= (j.pages || 1)) break;
  }
  return out;
}

// Posisi DLMM Pro yang masih terbuka. Gagal di sini tidak menjatuhkan posisi DLMM biasa.
async function openPro(w, prev) {
  const groups = await proPages("wallets/" + w + "/positions/pools?status=open");
  const pools = [];
  let pos = 0, fee = 0, pnl = 0, n = 0;
  for (const g of groups) {
    pos += +g.balances_sol || 0; fee += +g.unclaimed_fees_sol || 0; pnl += +g.pnl_sol || 0; n += g.positions_open || 0;
    const info = await getPool(g.pool_address).catch(() => null);
    const ps = await proPages("wallets/" + w + "/positions/pools/" + g.pool_address + "?status=open");
    const o = prev.find((x) => x.pro && x.addr === g.pool_address);
    const bins = proBins(ps);
    pools.push({
      addr: g.pool_address, pro: true, w, x: info?.x || o?.x || "?", y: info?.y || o?.y || "?",
      mx: info?.mx, my: info?.my, ix: (info?.mx && st.ic[info.mx]) || o?.ix || null, iy: (info?.my && st.ic[info.my]) || o?.iy || null,
      bin: 1, spacing: g.pool?.tick_spacing ?? info?.bin ?? null,
      act: g.pool?.tick_current_id ?? o?.act ?? null, px: g.pool?.pool_price ?? info?.px ?? o?.px ?? null,
      bins: bins.length ? bins : o?.bins, tok: proTok(ps) || o?.tok || null, done: true,
      sol: +g.balances_sol || 0, fee: +g.unclaimed_fees_sol || 0, pnl: +g.pnl_sol || 0, out: !!g.out_of_range,
      pk: ps.map((p) => p.position_address).filter(Boolean),
    });
  }
  loadIcons(pools.flatMap((p) => [p.mx, p.my]));
  return { pools, pos, fee, pnl, n };
}

async function proLife(w) {
  const rows = await proPages("wallets/" + w + "/positions/pools?status=closed");
  return rows.reduce((t, p) => ({ sol: t.sol + (+p.pnl_sol || 0), usd: t.usd + (+p.pnl_usd || 0), n: t.n + (p.positions_closed || 0) }), { sol: 0, usd: 0, n: 0 });
}

let nOpen = null;
export async function getDlmm() {
  const S = st.S;
  try {
    await Promise.all(wallets().map(async (w) => {
      const j = await jget("https://dlmm.datapi.meteora.ag/portfolio/open?user=" + w.a), t = j.total || {};
      const prev = S.dl[w.a]?.pools || [];
      const classic = (j.pools || []).map((p) => { const addr = p.poolAddress || p.address || p.pool_address || "", o = prev.find((x) => x.addr && x.addr === addr && !x.pro); return { addr, bins: o?.bins, act: o?.act, px: o?.px, tok: o?.tok, lq: o?.lq, lqT: o?.lqT, ix: p.tokenXIcon || null, iy: p.tokenYIcon || null, done: !!o?.done, w: w.a, x: p.tokenX, y: p.tokenY, bin: p.binStep, sol: +(p.balancesSol || 0), fee: +(p.unclaimedFeesSol || 0), pnl: +(p.pnlSol || 0), out: !!p.outOfRange }; });
      const pro = await openPro(w.a, prev).catch(() => ({ pools: prev.filter((x) => x.pro), pos: 0, fee: 0, pnl: 0, n: 0 }));
      S.dl[w.a] = { pos: +(t.balancesSol || 0) + pro.pos, fee: +(t.unclaimedFeesSol || 0) + pro.fee, pnl: +(t.pnlSol || 0) + pro.pnl, rent: S.dl[w.a]?.rent, n: (j.totalPositions || 0) + pro.n, pools: classic.concat(pro.pools) };
      await Promise.all(S.dl[w.a].pools.filter((q) => q.addr && !q.pro).map((q) => getBins(q)));
      const pk = [...new Set(S.dl[w.a].pools.flatMap((q) => q.pk || []))];
      S.dl[w.a].rent = await posRent(pk, Math.max(S.dl[w.a].n, pk.length));
      let life = null;
      try { const l = await jget("https://dlmm.datapi.meteora.ag/portfolio/total?user=" + w.a); life = { sol: +(l.totalPnlSol || 0), usd: +(l.totalPnlUsd || 0), n: l.totalClosedPositions || 0 }; } catch (_) {}
      try { const pl = await proLife(w.a); life = life ? { sol: life.sol + pl.sol, usd: life.usd + pl.usd, n: life.n + pl.n } : pl; } catch (_) {}
      if (life) S.life[w.a] = life;
    }));
    S.ok.dl = true; S.t.dl = Date.now();
    // Jumlah posisi terbuka berubah = ada yang baru ditutup/dibuka: riwayat langsung diperbarui.
    const n = wallets().reduce((t, w) => t + (S.dl[w.a]?.n || 0), 0);
    getClosed(nOpen != null && n !== nOpen); nOpen = n;
  } catch (e) { S.ok.dl = false; }
}

// ---------- riwayat posisi tertutup ----------
// Semua wallet akun (termasuk PDA HawkFi) digabung jadi satu daftar, terbaru dulu.
// Portfolio Meteora terurut lastClosedAt (terbaru dulu), jadi cukup baca pool sampai melewati batas waktu.
// Hasil per pool disimpan di localStorage (posisi tertutup tidak berubah lagi): pool yang lastClosedAt-nya
// tetap tidak diambil ulang, dan pool yang punya posisi baru cuma diambil halaman terbarunya.
const CL_KEY = "lh_clcache1";
const clCache = new Map((() => { try { return Object.entries(JSON.parse(ls.get(CL_KEY)) || {}); } catch (_) { return []; } })()); // key wallet+pool -> { last, cut, list }
function saveClCache() {
  const old = Date.now() / 1000 - 400 * 86400; // pool yang tak disentuh >400 hari dibuang
  for (const [k, v] of clCache) if (!(v.last >= old)) clCache.delete(k);
  try { localStorage.setItem(CL_KEY, JSON.stringify(Object.fromEntries(clCache))); } catch (_) { ls.del(CL_KEY); }
}
const DATAPI = "https://dlmm.datapi.meteora.ag/";
// Datapi membatasi laju (429): tunggu sebentar lalu coba lagi.
async function dget(u) {
  for (let i = 0; ; i++) {
    try { return await jget(u); }
    catch (e) { if (i >= 3 || (typeof e === "number" && e !== 429 && e < 500)) throw e; await new Promise((r) => setTimeout(r, 800 * 2 ** i + Math.random() * 400)); }
  }
}
const dayStart = (d) => Date.parse(d + "T00:00:00+07:00") / 1000;
// Rentang periode yang dipilih: { a, b } tanggal WIB (inklusif) dan n jumlah hari. Custom atau n hari terakhir.
const addDay = (d, k) => new Date(Date.parse(d) + k * 864e5).toISOString().slice(0, 10);
export const closedSpan = () => { const c = st.cl.custom, b = c ? c.b : wibToday(), a = c ? c.a : addDay(b, -(st.cl.days - 1)); return { a, b, n: Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1, custom: !!c }; };
const clCut = () => dayStart(closedSpan().a);
const clEnd = () => dayStart(closedSpan().b) + 86400;
const inSpan = (x) => x.close >= clCut() && x.close < clEnd();

async function closedOfPool(w, p, cut) {
  const k = w + p.poolAddress, c = clCache.get(k);
  if (c && c.last === p.lastClosedAt && c.cut <= cut) return c.list;
  // Cache sudah mencakup periode ini: cukup ambil posisi yang ditutup sesudah yang terakhir tersimpan.
  const inc = c && c.cut <= cut ? c.list.reduce((m, x) => Math.max(m, x.close), 0) : null;
  const known = new Set(inc != null ? c.list.map((x) => x.id) : []);
  const stop = inc ?? cut;
  const out = [];
  for (let page = 1; page <= 60; page++) {
    const j = await dget(DATAPI + "positions/" + p.poolAddress + "/pnl?user=" + w + "&status=closed&page_size=100&page=" + page);
    const ps = j.positions || [];
    for (const x of ps) {
      if (!x.isClosed || !(x.closedAt >= cut) || known.has(x.positionAddress)) continue;
      out.push({
        id: x.positionAddress, w, pool: p.poolAddress, x: p.tokenX, y: p.tokenY, ix: p.tokenXIcon || null, iy: p.tokenYIcon || null,
        open: x.createdAt, close: x.closedAt, sol: +x.pnlSol || 0, usd: +x.pnlUsd || 0, pct: +x.pnlSolPctChange || 0,
        fee: +(x.allTimeFees?.total?.sol) || 0,
      });
    }
    if (!j.hasNext || !ps.length || ps[ps.length - 1].closedAt <= stop) break;
  }
  const list = inc != null ? out.concat(c.list).sort((a, b) => b.close - a.close) : out;
  clCache.set(k, { last: p.lastClosedAt, cut: inc != null ? c.cut : cut, list });
  return list;
}

async function closedOfWallet(w, cut) {
  const pools = [];
  for (let page = 1; page <= 10; page++) {
    const j = await dget(DATAPI + "portfolio?user=" + w + "&page_size=100&page=" + page);
    const all = j.pools || [], ok = all.filter((p) => p.lastClosedAt >= cut);
    pools.push(...ok);
    if (ok.length < all.length || !j.hasNext) break;
  }
  const res = [];
  for (let i = 0; i < pools.length; i += 3) res.push(...(await Promise.all(pools.slice(i, i + 3).map((p) => closedOfPool(w, p, cut)))));
  return res.flat();
}

async function closedProPool(w, g, cut) {
  const k = "pro:" + w + g.pool_address, c = clCache.get(k), last = g.last_activity_at;
  if (c && c.last === last && c.cut <= cut) return c.list;
  const inc = c && c.cut <= cut ? c.list.reduce((m, x) => Math.max(m, x.close), 0) : null;
  const known = new Set(inc != null ? c.list.map((x) => x.id) : []);
  const stop = inc ?? cut;
  const meta = await getPool(g.pool_address).catch(() => null);
  const out = [];
  for (let page = 1; page <= 20; page++) {
    const j = await dget(PROAPI + "wallets/" + w + "/positions/pools/" + g.pool_address + "?status=closed&page_size=100&page=" + page);
    const ps = j.data || [];
    for (const x of ps) {
      if (!x.is_closed || !(x.closed_at >= cut) || known.has(x.position_address)) continue;
      out.push({
        id: x.position_address, w, pool: g.pool_address, pro: true,
        x: meta?.x || "?", y: meta?.y || "?", mx: meta?.mx, my: meta?.my,
        ix: (meta?.mx && st.ic[meta.mx]) || null, iy: (meta?.my && st.ic[meta.my]) || null,
        open: x.created_at || x.closed_at, close: x.closed_at, sol: +x.pnl_sol || 0, usd: +x.pnl_usd || 0, pct: +x.pnl_sol_pct_change || 0,
        fee: +(x.all_time_fees?.total?.sol) || 0,
      });
    }
    const oldest = ps.length ? ps[ps.length - 1].closed_at : 0;
    if (page >= (j.pages || 1) || !ps.length || oldest <= stop) break;
  }
  const list = inc != null ? out.concat(c.list).sort((a, b) => b.close - a.close) : out;
  clCache.set(k, { last, cut: inc != null ? c.cut : cut, list });
  return list;
}

async function closedProWallet(w, cut) {
  const pools = [];
  for (let page = 1; page <= 10; page++) {
    const j = await dget(PROAPI + "wallets/" + w + "/positions/pools?status=closed&page_size=100&page=" + page);
    const all = j.data || [], ok = all.filter((p) => p.last_activity_at >= cut);
    pools.push(...ok);
    if (ok.length < all.length || page >= (j.pages || 1) || !all.length) break;
  }
  const res = [];
  for (let i = 0; i < pools.length; i += 3) res.push(...(await Promise.all(pools.slice(i, i + 3).map((p) => closedProPool(w, p, cut)))));
  return res.flat();
}

let again = false;
// force: abaikan jeda 60 detik (mis. saat rentang hari diperluas).
export async function getClosed(force) {
  const C = st.cl;
  if (C.busy) { if (force) again = true; return; }
  if (!force && Date.now() - C.t < 60000) return;
  C.busy = true;
  const aid = acc().id, cut = clCut();
  try {
    const all = (await Promise.all(wallets().map(async (w) => {
      const classic = await closedOfWallet(w.a, cut);
      const pro = await closedProWallet(w.a, cut).catch(() => []);
      return classic.concat(pro);
    }))).flat();
    if (aid !== acc().id) return;
    const seen = new Set();
    C.list = all.filter((x) => !seen.has(x.id) && seen.add(x.id)).sort((a, b) => b.close - a.close);
    loadIcons(C.list.flatMap((x) => [x.mx, x.my]));
    C.cut = cut; C.t = Date.now(); C.err = false;
  } catch (_) { if (aid === acc().id) C.err = true; }
  finally { saveClCache(); C.busy = false; if (again) { again = false; getClosed(true); } }
}
// Posisi tertutup dikelompokkan per hari WIB (terbaru dulu), plus total rentang yang dimuat.
export const wibAt = (s) => new Date((s + 7 * 3600) * 1000).toISOString();
export function closedDays() {
  const g = [];
  for (const x of st.cl.list || []) {
    if (!inSpan(x)) continue; // di luar periode (mis. sisa periode lebih panjang, atau sesudah tanggal akhir custom)
    const d = wibAt(x.close).slice(0, 10);
    let e = g[g.length - 1];
    if (!e || e.d !== d) g.push((e = { d, rows: [], sol: 0, usd: 0, win: 0 }));
    e.rows.push(x); e.sol += x.sol; e.usd += x.usd; if (x.sol > 0) e.win++;
  }
  return g;
}
export const closedSum = () => (st.cl.list || []).filter(inSpan).reduce((t, x) => ({ sol: t.sol + x.sol, usd: t.usd + x.usd, n: t.n + 1, win: t.win + (x.sol > 0 ? 1 : 0) }), { sol: 0, usd: 0, n: 0, win: 0 });
export const setClosedRange = (n) => { if (n === st.cl.days && !st.cl.custom) return; st.cl.days = n; st.cl.custom = null; ls.set("lh_clrange", String(n)); ls.del("lh_clcustom"); return getClosed(true); };
// Periode custom: tanggal a..b (WIB, inklusif); urutan dibalik kalau terbalik.
export const setClosedCustom = (a, b) => { if (a > b) [a, b] = [b, a]; st.cl.custom = { a, b }; ls.set("lh_clcustom", JSON.stringify({ a, b })); return getClosed(true); };
// Riwayat belum siap: belum pernah dimuat, atau periode yang lebih panjang sedang dimuat.
export const closedPending = () => st.cl.list == null || (st.cl.busy && st.cl.cut > clCut());
export const shortRange = (a, b) => { const sd = (d) => tgl(d, { day: "numeric", month: "short" }); return a === b ? sd(a) : a.slice(0, 7) === b.slice(0, 7) ? +a.slice(8) + "–" + sd(b) : sd(a) + " – " + sd(b); };
export const closedRangeName = () => { const c = st.cl.custom; return c ? shortRange(c.a, c.b) : (CL_RANGES.find((x) => x[1] === st.cl.days) || CL_RANGES[0])[2]; };
export const resetClosed = () => { nOpen = null; st.cl.list = null; st.cl.t = 0; st.cl.err = false; };

export const walSol = () => wallets().reduce((s, w) => s + (st.S.bal[w.a] || 0), 0);
export const rentSol = () => wallets().reduce((s, w) => s + (st.S.dl[w.a]?.rent || 0), 0);
export const dlSol = () => wallets().reduce((s, w) => s + ((st.S.dl[w.a]?.pos || 0) + (st.S.dl[w.a]?.fee || 0) + (st.S.dl[w.a]?.rent || 0)), 0);
export const usdcSol = () => (st.S.price ? wallets().reduce((t, w) => t + (st.S.usdc[w.a] || 0), 0) / st.S.price : 0);
export const totalSol = () => walSol() + dlSol() + usdcSol();
export const haveAll = () => wallets().every((w) => st.S.bal[w.a] != null && st.S.dl[w.a]?.rent != null);

// Baris laporan + baris "hari ini" live (jika data live sudah lengkap).
export function vrows() {
  const rows = st.rows;
  if (!rows.length) return rows;
  if (!haveAll() || !st.S.price) return rows;
  const today = wibToday();
  if (rows.find((x) => x.d === today && x.live)) return rows;
  const base = rows.filter((r) => r.d < today);
  let prev = base[base.length - 1];
  if (!prev) { const f = rows[0]; if (!f || f.d !== today) return rows; prev = { usd: f.usd, pnlT: 0 }; }
  const sol = totalSol(), u = sol * st.S.price, man = (rows.find((r) => r.d === today) || {}).dep || 0;
  const dep = depFor(today) || man, pd = u - prev.usd - dep;
  return [...base, { d: today, sol, price: st.S.price, usd: u, pnlD: pd, pnlT: prev.pnlT + pd, dep, live: true, note: "Live: wallet " + fmt(walSol(), 4) + " + posisi DLMM " + fmt(dlSol(), 4) + " SOL (termasuk rent " + fmt(rentSol(), 4) + ")" }];
}

export function partnerCalc() {
  if (!acc().partner || !st.T || !st.last) return null;
  const live = haveAll() && st.S.price;
  const K3 = live ? totalSol() : st.last.sol, price = live ? st.S.price : st.last.price;
  return { ...calcPartners(st.T, K3, price, wibToday()), live };
}

// Riwayat PnL harian per anggota (termasuk baris live hari ini). Kunci: nama partner atau "pengelola".
export function partnerHist() {
  if (!acc().partner || !st.T) return {};
  return partnerHistory(st.T, vrows());
}

// PnL dalam SOL = saldo SOL dikurangi modal bersih.
export function pnlSol(r) {
  if (!st.T) return 0;
  const a0 = st.T.awal ? st.T.awal.sol : (st.hist[0] ? st.hist[0].sol : r.sol), d0 = st.T.awal ? "0000" : (st.hist[0] ? st.hist[0].d : "0000");
  const dep = st.T.rows.filter((t) => t.tipe !== "Awal" && t.d > d0 && t.d <= r.d).reduce((a, t) => a + t.usd / t.harga, 0);
  return r.sol - a0 - dep;
}

// Profit SOL seorang partner (keluar: sisa SOL dikurangi modal).
export const profSol = (p) => (p.keluar ? p.sisaSol - p.modalSol : p.pnlSol);

// ---------- muat data ----------
export async function loadData() {
  let h = null, t = null, i = [];
  const aid = acc().id, dir = acc().dir;
  try {
    const r = await fetch("/api/data?acc=" + aid, { cache: "no-store" });
    if (r.ok) { const j = await r.json(); if (Array.isArray(j.history) && j.transaksi && j.transaksi.rows) { h = j.history; t = j.transaksi; i = Array.isArray(j.intraday) ? j.intraday : []; } }
  } catch (_) {}
  if (!h) {
    [h, t] = await Promise.all([
      fetch("data/" + dir + "history.json", { cache: "no-store" }).then((r) => r.json()).catch(() => null),
      fetch("data/" + dir + "transaksi.json", { cache: "no-store" }).then((r) => r.json()).catch(() => null),
    ]);
  }
  return Array.isArray(h) && t && aid === acc().id ? { h, t, i } : null;
}

export async function refreshData() {
  if (tBusy) return;
  const d = await loadData();
  if (d) { st.hist = d.h; st.T = d.t; st.intra = d.i; rebuild(); }
}

export async function getKurs() {
  if (st.FX.idr && Date.now() - st.FX.at < 60e3) return;
  try { const j = await jget("/api/kurs"); if (j.idr > 0) { st.FX.idr = j.idr; st.FX.src = j.src; st.FX.at = Date.now(); return; } } catch (_) {}
  try { const j = await jget("https://api.coinbase.com/v2/exchange-rates?currency=USD"); const v = +j.data.rates.IDR; if (v > 0) { st.FX.idr = v; st.FX.src = "Coinbase"; st.FX.at = Date.now(); return; } } catch (_) {}
  try { const j = await jget("https://open.er-api.com/v6/latest/USD"); const v = +j.rates.IDR; if (v > 0) { st.FX.idr = v; st.FX.src = "open.er-api.com (harian)"; st.FX.at = Date.now(); } } catch (_) {}
}

// Umur data live untuk menu akun. Teksnya kosong selama data masih baru.
export function updText(now) {
  const S = st.S, tOld = Math.min(S.t.price || 0, S.t.rpc || 0, S.t.dl || 0), age = tOld ? (now - tOld) / 1000 : Infinity;
  const txt = !tOld ? "Data belum masuk" : age < 75 ? "" : "Data terakhir " + (age < 3600 ? Math.round(age / 60) + " menit" : "lebih dari 1 jam") + " lalu";
  return { txt, old: !tOld || age >= 75 };
}

// ---------- kirim ke API (PIN) ----------
let tBusy = false;

// Laporan harian (/api/riwayat). Hasil: { ok, badPin, error }.
export async function riwayatPost(pin, payload) {
  try {
    const r = await fetch("/api/riwayat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pin, acc: acc().id, ...payload }) });
    const j = await r.json().catch(() => ({ error: "respons tidak terbaca" }));
    if (!r.ok) return { ok: false, badPin: r.status === 401, error: j.error || "Gagal menyimpan" };
    st.hist = j.rows; rebuild();
    return { ok: true };
  } catch (e) { return { ok: false, error: "Tidak bisa terhubung ke server" }; }
}

// Transaksi partner (/api/transaksi). Hasil: { ok, badPin, error }.
export async function transaksiPost(pin, body) {
  if (tBusy) return { ok: false, error: null };
  tBusy = true;
  try {
    const r = await fetch("/api/transaksi", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pin, acc: acc().id, ...body }) });
    const j = await r.json().catch(() => ({ error: "respons tidak terbaca" }));
    if (!r.ok) return { ok: false, badPin: r.status === 401, error: j.error || "Gagal menyimpan" };
    st.T.rows = j.rows;
    return { ok: true };
  } catch (e) { return { ok: false, error: "Tidak bisa terhubung ke server" }; }
  finally { tBusy = false; }
}

// ---------- grafik harga (candle pool dari API data Meteora, gratis) ----------
// tf: 5m 30m 1h 2h 4h 12h 24h. Hasil: [{ t (ms), o, h, l, c }] lama ke baru. Disimpan 60 detik per kunci.
const ohlcvCache = new Map();
const TF_SEC = { "5m": 300, "30m": 1800, "1h": 3600, "2h": 7200, "4h": 14400, "12h": 43200, "24h": 86400 };
// API menolak rentang di atas ~100 candle ("time range too large"), jadi dipecah per 90 candle.
async function poolApi(addr) {
  try { return (await getPool(addr)).pro ? PROAPI : DATAPI; } catch (_) { return DATAPI; }
}
async function series(addr, path, tf, days) {
  const base = await poolApi(addr);
  const step = TF_SEC[tf] * 90, end = Math.floor(Date.now() / 1000), start = end - days * 86400;
  const parts = [];
  for (let a = start; a < end; a += step) parts.push(dget(base + "pools/" + addr + "/" + path + "?timeframe=" + tf + "&start_time=" + a + "&end_time=" + Math.min(a + step, end)));
  const seen = new Map();
  for (const j of await Promise.all(parts)) for (const x of j.data || []) seen.set(x.timestamp, x);
  // Candle yang belum dimulai (API kadang ikut mengirimnya) dibuang.
  const now = Date.now();
  return [...seen.values()].filter((x) => x.timestamp * 1000 <= now).sort((a, b) => a.timestamp - b.timestamp);
}
export async function getOhlcv(addr, tf, days) {
  const k = addr + tf + days, c = ohlcvCache.get(k);
  if (c && Date.now() - c.at < 60000) return c.rows;
  const rows = (await series(addr, "ohlcv", tf, days)).map((x) => ({ t: x.timestamp * 1000, o: +x.open, h: +x.high, l: +x.low, c: +x.close, vol: +x.volume || 0 })).filter((x) => x.c > 0);
  ohlcvCache.set(k, { at: Date.now(), rows });
  return rows;
}
// Volume dan fee pool per jam (atau per `tf`) dalam USD, untuk analitik halaman posisi. `fees` dari API sudah bersih dari bagian protokol (protocol_fees terpisah). Hasil: [{ t (ms), vol, fee }] lama ke baru. Disimpan 5 menit.
const volCache = new Map();
export async function getVolHist(addr, days, tf = "1h") {
  const k = addr + tf + days, c = volCache.get(k);
  if (c && Date.now() - c.at < 300000) return c.rows;
  const rows = (await series(addr, "volume/history", tf, days)).map((x) => ({ t: x.timestamp * 1000, vol: +x.volume || 0, fee: +x.fees || 0 }));
  volCache.set(k, { at: Date.now(), rows });
  return rows;
}
// Posisi terbuka akun di satu pool (semua wallet digabung): fee terkumpul sejak dibuka (sudah diklaim
// ditambah yang belum diklaim), nilai, umur, dan fee/TVL 24 jam posisi (dibobot nilai).
// USD kecuali yang berakhiran Sol. Null kalau tidak ada posisi. Disimpan 60 detik.
const posCache = new Map();
export async function getPosStats(addr) {
  const held = wallets().flatMap((w) => (st.S.dl[w.a]?.pools || []).filter((p) => p.addr === addr).map((p) => ({ w: w.a, pro: !!p.pro })));
  const ws = [...new Set(held.map((x) => x.w))];
  const k = addr + ws.join(), c = posCache.get(k);
  if (c && Date.now() - c.at < 60000) return c.p;
  const pro = held.some((x) => x.pro);
  const ps = pro
    ? (await Promise.all(ws.map((w) => proPages("wallets/" + w + "/positions/pools/" + addr + "?status=open")))).flat()
    : (await Promise.all(ws.map((w) => jget(DATAPI + "positions/" + addr + "/pnl?user=" + w + "&status=open&page_size=100")))).flatMap((j) => j.positions || []);
  let p = null;
  if (ps.length) {
    p = { fee: 0, feeSol: 0, val: 0, fpt: 0, open: Infinity, n: ps.length };
    for (const x of ps) {
      if (pro) {
        const un = x.unrealized_pnl || {}, v = +un.balances || 0;
        p.fee += (+x.all_time_fees?.total?.usd || 0) + (+un.unclaimed_fee_token_x?.usd || 0) + (+un.unclaimed_fee_token_y?.usd || 0);
        p.feeSol += (+x.all_time_fees?.total?.sol || 0) + (+un.unclaimed_fee_token_x?.amount_sol || 0) + (+un.unclaimed_fee_token_y?.amount_sol || 0);
        p.val += v;
        p.fpt += (+x.fee_per_tvl_24h || 0) * v;
        p.open = Math.min(p.open, (x.created_at || 0) * 1000);
      } else {
        const v = +x.unrealizedPnl?.balances || 0, un = x.unrealizedPnl || {};
        // Fee terkumpul = fee yang sudah diklaim (allTimeFees) + fee yang masih nempel di posisi.
        p.fee += (+x.allTimeFees?.total?.usd || 0) + (+un.unclaimedFeeTokenX?.usd || 0) + (+un.unclaimedFeeTokenY?.usd || 0);
        p.feeSol += (+x.allTimeFees?.total?.sol || 0) + (+un.unclaimedFeeTokenX?.amountSol || 0) + (+un.unclaimedFeeTokenY?.amountSol || 0);
        p.val += v;
        p.fpt += (+x.feePerTvl24h || 0) * v;
        p.open = Math.min(p.open, x.createdAt * 1000);
      }
    }
    p.fpt = p.val ? p.fpt / p.val : 0; // persen per 24 jam
  }
  posCache.set(k, { at: Date.now(), p });
  return p;
}
// Info pool (nama token, bin step, volume, TVL, fee) untuk halaman grafik. Volume dan fee dalam USD. Disimpan 60 detik.
const poolCache = new Map();
export async function getPool(addr) {
  const c = poolCache.get(addr);
  if (c && Date.now() - c.at < 60000) return c.p;
  let p, mx, my;
  try {
    const j = await jget(DATAPI + "pools/" + addr);
    const n = (v) => (v != null && isFinite(+v) ? +v : null);
    p = {
      x: j.token_x?.symbol, y: j.token_y?.symbol, px: +j.current_price || null, bin: j.pool_config?.bin_step,
      vol24: n(j.volume?.["24h"]), vol1: n(j.volume?.["1h"]), tvl: n(j.tvl), fee24: n(j.fees?.["24h"]), apr: n(j.apr), volAll: n(j.cumulative_metrics?.volume), at: n(j.created_at),
      dx: j.token_x?.decimals, dy: j.token_y?.decimals, ux: n(j.token_x?.price), uy: n(j.token_y?.price),
      // Tarif swap efektif 24 jam (termasuk fee dinamis dan bagian protokol), cadangannya fee dasar pool.
      swapFee: j.volume?.["24h"] > 0 && j.fees?.["24h"] > 0 ? ((j.fees["24h"] + (j.protocol_fees?.["24h"] || 0)) / j.volume["24h"]) * 100 : n(j.pool_config?.base_fee_pct) || 0,
    };
    mx = j.token_x?.address; my = j.token_y?.address;
  } catch (e) {
    const j = await jget(PROAPI + "pools/" + addr);
    p = proPool(j); mx = p.mx; my = p.my;
  }
  poolCache.set(addr, { at: Date.now(), p });
  if (p.x) { st.pm[addr] = { x: p.x, y: p.y, mx, my, pro: !!p.pro }; loadIcons([mx, my]); }
  return p;
}

// Likuiditas pool per bin di sekitar harga (USD), dibaca dari chain: median bin aktif ±5. Dipakai simulasi untuk
// porsi fee per bin. Bin jauh dari harga tidak ikut dihitung karena hampir tidak pernah dilewati swap. Disimpan 60 detik.
const binLiqCache = new Map();
export async function getBinLiq(addr) {
  const c = binLiqCache.get(addr);
  if (c && Date.now() - c.at < 60000) return c.v;
  const p = await getPool(addr), get = accGetter(rpc);
  if (p.pro) { binLiqCache.set(addr, { at: Date.now(), v: null }); return null; }
  if (p.dx == null || p.dy == null || !(p.ux > 0) || !(p.uy > 0) || !p.bin || !p.px) throw new Error("pool");
  const pair = await get(addr);
  if (!pair) throw new Error("lbpair");
  const act = lbPairActive(pair), W = 5;
  const idx = [...new Set([arrIdx(act - W), arrIdx(act + W)])];
  const arrs = {};
  await Promise.all(idx.map(async (i) => { arrs[i] = await get(await binArrayPda(addr, i)); }));
  const vals = [];
  for (let id = act - W; id <= act + W; id++) {
    const a = arrIdx(id);
    if (!arrs[a]) continue;
    const b = decodeBin(arrs[a], id - a * BIN_SLOTS);
    const px = p.px * Math.pow(1 + p.bin / 10000, id - act);
    vals.push((Number(b.x) / 10 ** p.dx) * px * p.uy + (Number(b.y) / 10 ** p.dy) * p.uy);
  }
  const s = vals.filter((v) => v > 0).sort((a, b) => a - b);
  const v = s.length ? s[s.length >> 1] : null;
  binLiqCache.set(addr, { at: Date.now(), v });
  return v;
}

// ---------- cari pool (command box) ----------
// Daftar pool dari API data Meteora. Filter TVL minimum membuang pool kosong yang rasio fee-nya meledak.
export const POOL_LISTS = [
  ["Ramai", "ramai", { sort_by: "volume_24h:desc", filter_by: "tvl>10000" }],
  ["Top performa", "top", { sort_by: "fee_tvl_ratio_24h:desc", filter_by: "tvl>10000&&volume_24h>50000" }],
  ["Terbaru", "baru", { sort_by: "pool_created_at:desc", filter_by: "tvl>5000" }],
];
const poolRow = (j) => ({
  addr: j.address, x: j.token_x?.symbol || "?", y: j.token_y?.symbol || "?", mx: j.token_x?.address, my: j.token_y?.address, bin: j.pool_config?.bin_step,
  tvl: +j.tvl || 0, vol24: +j.volume?.["24h"] || 0, ftr: +j.fee_tvl_ratio?.["24h"] || 0, at: j.created_at,
});
const listCache = new Map();
const poolScore = (kind, p) => (kind === "baru" ? p.at || 0 : kind === "top" ? p.ftr : p.vol24);
// kind = id dari POOL_LISTS, atau teks bebas ("sol usdc", "jup", alamat token) untuk pencarian.
export async function findPools(kind) {
  const c = listCache.get(kind);
  if (c && Date.now() - c.at < 60000) return c.rows;
  const preset = POOL_LISTS.find((l) => l[1] === kind);
  const q = new URLSearchParams({ page_size: "20", ...(preset ? preset[2] : { query: kind, sort_by: "volume_24h:desc" }) });
  const [classic, pro] = await Promise.allSettled([dget(DATAPI + "pools?" + q), dget(PROAPI + "pools?" + q)]);
  if (classic.status !== "fulfilled" && pro.status !== "fulfilled") throw classic.reason;
  const rows = [
    ...(classic.status === "fulfilled" ? (classic.value.data || []).filter((p) => !p.is_blacklisted).map(poolRow) : []),
    ...(pro.status === "fulfilled" ? (pro.value.data || []).filter((p) => !p.is_blacklisted).map(proRow) : []),
  ].sort((a, b) => poolScore(kind, b) - poolScore(kind, a)).slice(0, 20);
  listCache.set(kind, { at: Date.now(), rows });
  loadIcons(rows.flatMap((r) => [r.mx, r.my]));
  return rows;
}
// Ikon token dari API token Jupiter (datapi Meteora tidak punya). Hasil masuk st.ic
// (mint -> url, null = tidak ada) supaya daftar yang sudah tampil ikut terisi.
// Permintaan digabung dan diulang saat Jupiter membatasi laju (429), supaya logo tidak tertinggal huruf.
const iconQ = new Set();
let iconBusy = false;
async function iconBatch(mints) {
  for (let n = 0; ; n++) {
    try {
      const j = await jget("https://lite-api.jup.ag/tokens/v2/search?query=" + mints.join(","));
      for (const t of j || []) if (t.icon) st.ic[t.id] = t.icon;
      return;
    } catch (e) {
      if (n >= 4 || (typeof e === "number" && e !== 429 && e < 500)) {
        for (const m of mints) delete st.ic[m];
        return;
      }
      await new Promise((r) => setTimeout(r, 700 * 2 ** n + Math.random() * 300));
    }
  }
}
export async function loadIcons(mints) {
  for (const m of new Set(mints)) if (m && !(m in st.ic)) { st.ic[m] = null; iconQ.add(m); }
  if (iconBusy || !iconQ.size) return;
  iconBusy = true;
  try {
    while (iconQ.size) {
      const batch = [...iconQ].slice(0, 20);
      for (const m of batch) iconQ.delete(m);
      await iconBatch(batch);
      if (iconQ.size) await new Promise((r) => setTimeout(r, 250));
    }
  } finally { iconBusy = false; }
}
// Buka halaman grafik pool dan catat di st.recent (terbaru dulu, maks 5, disimpan di localStorage).
export function openPool(p) {
  st.pm[p.addr] = { x: p.x, y: p.y, mx: p.mx, my: p.my };
  st.recent = [p, ...st.recent.filter((r) => r.addr !== p.addr)].slice(0, 5);
  ls.set("lh_pools_recent", JSON.stringify(st.recent));
  location.hash = "#grafik-" + p.addr;
}
// Statistik pasar SOL untuk halaman grafik SOL. CoinGecko (gratis, tanpa key) untuk kapitalisasi, volume,
// harga tertinggi/terendah 24 jam dan ATH; Jupiter (gratis) untuk likuiditas on-chain dan jumlah holder.
// Kalau salah satu gagal, yang lain dipakai sebagai cadangan. Disimpan 60 detik.
let solStats = null;
export async function getSolStats() {
  if (solStats && Date.now() - solStats.at < 60000) return solStats.s;
  const [cg, jp] = await Promise.allSettled([
    jget("https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=solana").then((j) => j[0]),
    jget("https://lite-api.jup.ag/tokens/v2/search?query=" + WSOL).then((j) => j.find((x) => x.id === WSOL)),
  ]);
  const c = cg.status === "fulfilled" ? cg.value || {} : {}, j = jp.status === "fulfilled" ? jp.value || {} : {};
  if (!c.market_cap && !j.mcap) throw new Error("stats");
  const n = (v) => (v != null && isFinite(+v) && +v > 0 ? +v : null);
  const vol = j.stats24h ? (+j.stats24h.buyVolume || 0) + (+j.stats24h.sellVolume || 0) : null;
  const s = {
    mcap: n(c.market_cap) ?? n(j.mcap), rank: c.market_cap_rank || null,
    fdv: n(c.fully_diluted_valuation) ?? n(j.fdv),
    vol: n(c.total_volume) ?? n(vol),
    hi: n(c.high_24h), lo: n(c.low_24h),
    ath: n(c.ath), athPct: c.ath_change_percentage ?? null,
    circ: n(c.circulating_supply) ?? n(j.circSupply), total: n(c.total_supply) ?? n(j.totalSupply),
    liq: n(j.liquidity), holders: n(j.holderCount),
  };
  solStats = { at: Date.now(), s };
  return s;
}
