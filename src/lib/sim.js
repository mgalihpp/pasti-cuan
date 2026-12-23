// Simulasi posisi DLMM (Spot, Curve, Bid-Ask) dari riwayat harga dan fee pool per candle (1 jam atau 5 menit).
// Tiap candle di riwayat jadi satu percobaan: posisi dibuka di harga pembukaan candle itu, dibiarkan `hours` jam.
// Semua nilai dalam USD; harga token quote dianggap tetap selama percobaan.

// Rentang bin relatif terhadap bin harga saat dibuka. Sisi "down" hanya token quote di bawah harga,
// "up" hanya token base di atas harga (seperti posisi satu sisi di Meteora).
export function binRange(n, side) {
  if (side === "down") return [-n, -1];
  if (side === "up") return [1, n];
  const lo = -Math.floor((n - 1) / 2);
  return [lo, lo + n - 1];
}

// Batas harga range dibanding harga sekarang, dalam persen: [bawah, atas].
export function rangePct(n, side, bs) {
  const [lo, hi] = binRange(n, side), g = 1 + bs / 10000;
  return [(Math.pow(g, lo - 0.5) - 1) * 100, (Math.pow(g, hi + 0.5) - 1) * 100];
}

// Bobot nilai per bin (di harga bin itu sendiri) untuk bin lo..hi, sama dengan SDK Meteora (helpers/strategy.ts):
// Spot rata, Curve naik lurus dari tepi ke harga, Bid-Ask naik lurus dari harga ke tepi. Tiap sisi punya tepinya sendiri.
export function shapeWeights(shape, lo, hi) {
  const w = [], b = Math.min(hi, 0), a = Math.max(lo, 1);
  for (let k = lo; k <= hi; k++) {
    if (shape === "curve") w.push(k <= 0 ? k - lo + 1 : hi - k + 1);
    else if (shape === "bidask") w.push(k <= 0 ? b - k + 1 : k - a + 1);
    else w.push(1);
  }
  return w;
}

// Perkiraan berapa bin yang dilewati harga dalam satu jam, dari candle-nya. Batas bawahnya jarak buka ke
// tutup lewat titik tertinggi dan terendah; kalau geraknya banyak bin, bolak-balik di dalam jam dihitung dari
// variansi Garman-Klass (harga acak dengan variansi V bin melewati sekitar V bin).
const crossed = (x, g) => {
  if (!(x.l > 0) || !(x.h >= x.l) || !(x.o > 0)) return 0;
  const r = Math.log(x.h / x.l) / g, d = Math.abs(Math.log(x.c / x.o)) / g;
  return Math.max(2 * r - d, 0.5 * r * r - (2 * Math.LN2 - 1) * d * d);
};

// Likuiditas pool per bin di sekitar harga (USD) untuk tiap jam di px. Tidak ada sumber gratis yang menyimpan
// riwayat isi bin, tapi harga cuma bisa pindah bin kalau isinya habis ditukar: volume / jumlah bin yang dilewati
// = isi tiap bin. Skalanya dicocokkan ke isi bin sekarang dari chain (binLiq). vol: Map t -> volume jam itu (USD).
// Jendela 13 jam, dilebarkan kalau harga hampir diam. Null kalau harganya terlalu diam untuk dihitung.
const MIN_CROSS = 8;
export function liqSeries({ px, vol, bs, binLiq = null }) {
  const g = Math.log(1 + bs / 10000), n = px.length, V = [0], C = [0];
  for (let i = 0; i < n; i++) {
    // Jam yang volumenya belum masuk ke API tidak ikut dihitung.
    const v = vol.get(px[i].t) || 0;
    V.push(V[i] + v);
    C.push(C[i] + (v > 0 ? crossed(px[i], g) : 0));
  }
  if (!(C[n] >= MIN_CROSS)) return null;
  const at = (a, b) => { const c = C[b] - C[a]; return c >= MIN_CROSS && V[b] > V[a] ? (V[b] - V[a]) / c : null; };
  let now = null;
  for (let w = 25; now == null && w < 2 * n; w *= 2) now = at(Math.max(0, n - w), n);
  const k = binLiq > 0 && now > 0 ? binLiq / now : 1;
  return px.map((_, i) => {
    let r = null;
    for (let w = 6; r == null && w < 2 * n; w *= 2) r = at(Math.max(0, i - w), Math.min(n, i + w + 1));
    return r * k;
  });
}

// API melewatkan candle yang tidak punya transaksi. Diisi candle datar supaya jumlah candle = lama waktu.
export function fillGaps(px, ms) {
  const out = [];
  for (const x of px) {
    for (let p = out[out.length - 1]; p && x.t - p.t > ms; p = out[out.length - 1]) out.push({ t: p.t + ms, o: p.c, h: p.c, l: p.c, c: p.c });
    out.push(x);
  }
  return out;
}

// Kisaran 95% untuk rata-rata hasil per hari. Percobaan yang mulai berdekatan melihat harga yang hampir sama, jadi
// yang dihitung sebagai sampel adalah rata-rata tiap blok (minimal 1 hari, atau selama posisinya). Null kalau blok < 3.
const T95 = [12.71, 4.3, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23];
function band(nets, starts, block, mean) {
  const m = new Map();
  nets.forEach((v, i) => { const k = Math.floor(starts[i] / block), e = m.get(k) || [0, 0]; e[0] += v; e[1]++; m.set(k, e); });
  const most = Math.max(...[...m.values()].map((e) => e[1]));
  const b = [...m.values()].filter((e) => e[1] >= most / 2).map((e) => e[0] / e[1]), n = b.length;
  if (n < 3) return null;
  const avg = b.reduce((t, v) => t + v, 0) / n, sd = Math.sqrt(b.reduce((t, v) => t + (v - avg) ** 2, 0) / (n - 1));
  const w = ((T95[n - 2] ?? 2.1) * sd) / Math.sqrt(n);
  return [mean - w, mean + w];
}

// px: [{ t, o, h, l, c }] per `step` jam lama ke baru, tanpa celah; fee: Map t -> fee LP pool candle itu (USD);
// liq: likuiditas pool per bin tiap candle (liqSeries). Tanpa liq dipakai binLiq (isi bin sekarang), lalu setoran / TVL.
// rebal: tiap kali harga keluar range, posisi ditutup dan dibuka lagi berpusat di harga jam itu.
// Token yang perlu ditukar untuk membentuk posisi baru kena swapFee (persen); rugi harga posisi lama terkunci.
export function simulate({ px, fee, bs, n, side, shape = "spot", dep, hours, liq = null, binLiq = null, tvl = null, rebal = false, swapFee = 0, step = 1 }) {
  const g = Math.log(1 + bs / 10000), len = Math.round(hours / step);
  const [lo, hi] = binRange(n, side);
  // Posisi satu sisi dibuka tepat di sebelah harga, jadi bin harga (0) bukan tanda keluar range.
  const bot = Math.min(lo, 0), top = Math.max(hi, 0);
  // Cetakan posisi untuk setoran `dep`: nilai tiap bin dalam token quote pada harga bin itu. Setoran dibagi ke dua
  // sisi menurut jumlah bobotnya (bin harga setengah-setengah); token base tiap bin = bobot / harga bin, seperti di SDK.
  const w = shapeWeights(shape, lo, hi), q = w.map((_, j) => Math.exp((lo + j) * g));
  const sum = (f) => w.reduce((t, v, j) => t + f(v, lo + j, j), 0);
  const W = sum((v) => v), up = sum((v, k) => (k > 0 ? v : 0)), upq = sum((v, k, j) => (k > 0 ? v / q[j] : 0));
  const L = w.map((v, j) => (lo + j > 0 ? (dep * up * v) / (W * upq) : (dep * v) / W));
  const x0 = (dep * sum((v, k) => (k > 0 ? v : k === 0 ? v / 2 : 0))) / W, y0 = dep - x0;
  const xTarget = x0 / dep;
  // Porsi fee jam h untuk posisi skala s yang berpusat di pc. Fee jam itu dibagi rata ke semua bin yang disentuh
  // harga; tiap bin memberi isi posisi / (isi pool + isi posisi), dan bin di luar range tidak memberi apa-apa.
  const shareAt = (h, s, pc) => {
    const x = px[h], a = Math.round(Math.log(Math.min(x.l ?? x.c, x.c) / pc) / g), b = Math.round(Math.log(Math.max(x.h ?? x.c, x.c) / pc) / g);
    const pool = liq ? liq[h] : binLiq;
    let t = 0;
    for (let k = Math.max(a, lo); k <= Math.min(b, hi); k++) { const v = L[k - lo] * s; t += pool > 0 ? v / (pool + v) : tvl > 0 ? (dep * s) / (tvl + dep * s) : 0; }
    return t / (b - a + 1);
  };
  // Nilai posisi (skala s terhadap cetakan) di harga r relatif ke pusatnya, dan bagian yang berupa token base.
  const value = (s, r) => {
    const e = Math.round(Math.log(r) / g);
    let v = 0, xv = 0;
    for (let j = 0; j < L.length; j++) {
      const k = lo + j, xs = k > e ? 1 : k < e ? 0 : 0.5;
      v += L[j] * (1 - xs) + (L[j] / q[j]) * r * xs;
      xv += (L[j] / q[j]) * r * xs;
    }
    return [v * s, xv * s];
  };
  const runs = [];
  for (let i = 0; i + len <= px.length; i++) {
    const p0 = px[i].o;
    if (!(p0 > 0)) continue;
    let pc = p0, s = 1;
    let f = 0, inH = 0, exitH = null, exitDir = 0, rb = 0, cost = 0;
    for (let h = i; h < i + len; h++) {
      const c = px[h].c, k = Math.round(Math.log(c / pc) / g);
      if (k >= lo && k <= hi) inH++;
      f += (fee.get(px[h].t) || 0) * shareAt(h, s, pc);
      if (k >= bot && k <= top) continue;
      if (exitH == null) { exitH = (h - i + 1) * step; exitDir = k < bot ? -1 : 1; }
      if (!rebal || h === i + len - 1) continue;
      const [v, xv] = value(s, c / pc), sw = Math.abs(xv / v - xTarget) * v * swapFee / 100;
      cost += sw; rb++;
      pc = c; s = (v - sw) / dep;
    }
    const R = px[i + len - 1].c / p0;
    const [lp] = value(s, px[i + len - 1].c / pc);
    runs.push({ at: i * step, fee: f, il: lp + cost - (x0 * R + y0), cost, rb, inR: inH / len, exitH, exitDir });
  }
  if (!runs.length) return null;
  const d = hours / 24, N = runs.length;
  const avg = (fn) => runs.reduce((t, x) => t + fn(x), 0) / N;
  const ex = runs.filter((x) => x.exitH != null).map((x) => x.exitH).sort((a, b) => a - b);
  const net = (x) => x.fee + x.il - x.cost, netDay = avg(net) / d;
  return {
    n: N,
    feeDay: avg((x) => x.fee) / d,
    ilDay: avg((x) => x.il) / d,
    costDay: avg((x) => x.cost) / d,
    rbDay: avg((x) => x.rb) / d,
    netDay, band: band(runs.map((x) => net(x) / d), runs.map((x) => x.at), Math.max(24, hours), netDay),
    win: avg((x) => (net(x) > 0 ? 1 : 0)),
    inRange: avg((x) => x.inR),
    exited: ex.length / N,
    exitMed: ex.length ? ex[ex.length >> 1] : null,
    down: avg((x) => (x.exitDir < 0 ? 1 : 0)),
    up: avg((x) => (x.exitDir > 0 ? 1 : 0)),
  };
}
