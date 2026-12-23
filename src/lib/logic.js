// Konstanta, format, dan rumus sistem unit partner (tanpa state; dipakai komponen dan tes node).

export const WSOL = "So11111111111111111111111111111111111111112";
export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const RPCS = ["/api/rpc", "https://solana-rpc.publicnode.com", "https://api.mainnet-beta.solana.com"];
// Estimasi rent satu akun posisi DLMM (SOL), dipakai hanya kalau lamports akun posisi tidak bisa dibaca dari chain.
export const POS_RENT = 0.0573;
export const COLORS = ["#409CFF", "#30D158", "#FF9F0A", "#FF6482", "#64D2FF", "#BF5AF2"];

export const ACCS = {
  pasti: { id: "pasti", name: "Pasti Cuan", sub: "Dana partner, laporan harian DLMM", dir: "", partner: true, av: "P", wallets: [
    { n: "Wallet utama", a: "By6HpsukcTeVsV6FyBzhQJ2nzdHP46kXaSPtrCGUzoaR", ws: [] },
    { n: "PDA HawkFi", a: "FRX2rMo5RaNGP5ykNxZAfyrPyyH2LEYTs9reG5u6fsqd", ws: ["jaCVEH66z7EkyQxvCYoPd2GX929rbSYmKmH9WXvYgiS"] },
  ] },
  pribadi: { id: "pribadi", name: "Pribadi", sub: "Wallet pribadi, DLMM Meteora", dir: "pribadi/", partner: false, av: "G", wallets: [
    { n: "Wallet utama", a: "81gDB9FDGqLLiCVhNMXBAk9NotKNe2MRECSm8Ck7koGa", ws: [] },
    { n: "PDA HawkFi", a: "8ZSH4SNS7CC7VZF1SE786XFTBvBDMvLbJnWUHc1UzXG6", ws: ["Gb6nLhdqzb1i4Pp1qayhfY3tQBg1aqkeDcQgeQgyWuUK"] },
  ] },
};

// Formatter disimpan: membuatnya mahal, dan daftar panjang memformat ratusan angka dalam satu frame.
const NF = {}, DF = {};
export const numFmt = (loc, o) => (NF[loc + JSON.stringify(o)] ??= new Intl.NumberFormat(loc, o));
const df = (o) => (DF[JSON.stringify(o)] ??= new Intl.DateTimeFormat("id-ID", o));
export const fmt = (n, d = 2) => (n == null || isNaN(n) ? "--" : numFmt("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }).format(Number(n)));
export const tgl = (d, o = { day: "numeric", month: "short", year: "numeric" }) => { const t = new Date(d + "T00:00:00"); return isNaN(t) ? "Invalid Date" : df(o).format(t); };
export const slug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, "");
export const wibToday = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
export const cls = (n) => (n >= 0 ? "up" : "dn");

// Tiruan rumus sheet Partner/Setoran (sistem unit).
export function calcPartners(T, K3, price, upTo) {
  const rows = T.rows.filter((r) => r.d <= upTo);
  const sumAwalUsd = T.rows.filter((r) => r.tipe === "Awal").reduce((s, r) => s + r.usd, 0);
  let sumI = 0;
  const L = [];
  for (const r of rows) {
    let G, H, J;
    if (r.tipe === "Awal") { G = (T.awal.sol * r.usd) / sumAwalUsd; H = 1; J = (T.awal.usd * r.usd) / sumAwalUsd; }
    else { G = r.usd / r.harga; H = r.saldo / sumI; J = r.usd; }
    const I = G / H;
    sumI += I;
    L.push({ ...r, sol: G, nav: H, unit: I, modalUsd: J });
  }
  const names = [...new Set(rows.map((r) => r.nama))];
  const K4 = sumI, K5 = K4 ? K3 / K4 : 0, sumG = L.reduce((s, r) => s + r.sol, 0), C7 = K3 - sumG;
  const cP = T.bagiHasilPartner, cM = 1 - cP;
  // Satu anggota bisa punya beberapa siklus: "Tarik semua" menutup siklus, setoran sesudahnya membuka siklus baru.
  // Hanya siklus terakhir yang tampil sebagai partner.
  const siklus = (own) => {
    const out = [[]];
    for (const r of own) { out[out.length - 1].push(r); if (r.tipe === "Tarik semua") out.push([]); }
    return out.filter((c) => c.length);
  };
  const hitung = (own) => {
    const J = own.reduce((s, r) => s + r.unit, 0), K = own.reduce((s, r) => s + r.sol, 0);
    const keluar = own.some((r) => r.tipe === "Tarik semua");
    const share = C7 >= 0 ? cP * (J * K5 - K) : J * K5 - K;
    const E = keluar ? -K : share;
    const F = keluar ? 0 : K + E;
    const M = keluar ? K + share : 0;
    const setor = own.reduce((s, r) => s + r.usd, 0);
    const modal = own.reduce((s, r) => s + r.modalUsd, 0);
    return { unit: J, modalSol: K, keluar, pnlSol: E, nilaiSol: F, nilaiUsd: F * price, setorBersih: setor, pnlUsd: F * price - modal, sisaSol: M, tx: own };
  };
  let unitLama = 0;
  const P = names.map((n) => {
    const cs = siklus(L.filter((r) => r.nama === n));
    for (const c of cs.slice(0, -1)) unitLama += hitung(c).unit;
    return { nama: n, ...hitung(cs[cs.length - 1]) };
  });
  const aktifUnit = K4 - unitLama - P.filter((p) => p.keluar).reduce((s, p) => s + p.unit, 0);
  P.forEach((p) => { p.porsiModal = p.keluar || !aktifUnit ? 0 : p.unit / aktifUnit; p.porsiLaba = C7 ? p.pnlSol / C7 : 0; });
  const gal = C7 >= 0 ? C7 * cM : 0; // pengelola: tetap 10% dari profit, tanpa sisa/unit tambahan
  return { P, pengelola: { nama: T.pengelola, nilaiSol: gal, nilaiUsd: gal * price, pnlUsd: gal * price, porsiLaba: C7 ? gal / C7 : 0 }, nav: K5, unitTotal: K4, pnlSolTotal: C7, K3, price };
}

// Riwayat profit/loss per anggota sesuai porsinya: hitung ulang sistem unit di tiap baris laporan harian.
// PnL harian = selisih PnL kumulatif (USD dan SOL), jadi setoran/penarikan tidak terhitung sebagai profit.
// Hasil: { [nama]: [{ d, nilaiUsd, nilaiSol, pnlUsd, pnlSol, dUsd, dSol, tx, live }] } urut lama ke baru.
export function partnerHistory(T, rows) {
  const out = {}, prev = {};
  for (const r of rows) {
    if (!(r.sol > 0) || !(r.price > 0)) continue;
    const c = calcPartners(T, r.sol, r.price, r.d);
    const list = [...c.P.map((p) => ({ k: p.nama, p, sol: p.keluar ? p.sisaSol - p.modalSol : p.pnlSol, out: p.keluar })), { k: "pengelola", p: c.pengelola, sol: c.pengelola.nilaiSol, out: false }];
    for (const { k, p, sol, out: kel } of list) {
      let a = prev[k];
      if (a && a.out && kel) continue;
      if (a && a.out) a = undefined; // masuk lagi setelah keluar: siklus baru mulai dari nol // sudah keluar: angka tidak berubah lagi
      const tx = p.tx ? p.tx.filter((t) => t.d === r.d) : [];
      const e = { d: r.d, nilaiUsd: p.nilaiUsd, nilaiSol: p.nilaiSol, pnlUsd: p.pnlUsd, pnlSol: sol, dUsd: a ? p.pnlUsd - a.pnlUsd : p.pnlUsd, dSol: a ? sol - a.pnlSol : sol, tx, live: !!r.live, out: kel };
      (out[k] ||= []).push(e);
      prev[k] = e;
    }
  }
  return out;
}

// Setoran/penarikan yang belum masuk baris laporan mana pun sampai tanggal `d` (dihitung untuk baris baru sesudah `rows`).
// Ditelusuri berantai dari baris pertama yang punya kolom dep: tiap baris menyerap transaksi sejak baris sebelumnya,
// sisanya terbawa ke baris berikut. Jadi transaksi yang dicatat telat (sesudah snapshot hari itu) tetap terhitung sekali,
// dan tidak dikurangkan ulang di hari-hari sesudahnya.
export function pendingDep(rows, trx, d) {
  const tx = (trx || []).filter((r) => r.tipe !== "Awal");
  const between = (a, b) => tx.filter((r) => (a == null || r.d > a) && r.d <= b).reduce((t, r) => t + (+r.usd || 0), 0);
  const R = [...rows].filter((r) => r.d < d).sort((a, b) => (a.d < b.d ? -1 : 1));
  if (!R.length) return between(null, d);
  let k = R.findIndex((r) => r.dep != null);
  if (k < 0) k = R.length;
  let left = 0, last = R[Math.max(k - 1, 0)].d;
  for (let i = k; i < R.length; i++) { left += between(last, R[i].d) - (R[i].dep || 0); last = R[i].d; }
  return left + between(last, d);
}

// Pool DLMM SOL-USDC terbesar di Meteora: sumber candle harga SOL (gratis, API data Meteora).
export const SOL_POOL = "5rCf1DM8LjKTw4YqhnoLcngyZYeNnQqztScTogYHAS6";

// Harga kecil ditulis gaya Meteora: 0.000811 -> { a: "0.0", z: 3, b: "811" } (dirender 0.0₃811).
export function pxParts(n) {
  if (n == null || !isFinite(n)) return { a: "--", z: 0, b: "" };
  if (n >= 1) return { a: fmt(n, n >= 1000 ? 2 : 4), z: 0, b: "" };
  if (n >= 0.01) return { a: n.toFixed(4), z: 0, b: "" };
  const z = Math.floor(-Math.log10(n)); // jumlah nol setelah koma
  const sig = (n * Math.pow(10, z + 1)).toFixed(3).replace(".", "").replace(/0+$/, "") || "0";
  return { a: "0.0", z, b: sig.slice(0, 4) };
}
// Versi teks polos (untuk label di dalam SVG): nol berulang jadi angka subscript.
const SUB = "₀₁₂₃₄₅₆₇₈₉";
export const pxStr = (n) => { const p = pxParts(n); return p.a + (p.z ? String(p.z).replace(/\d/g, (d) => SUB[d]) + p.b : ""); };
