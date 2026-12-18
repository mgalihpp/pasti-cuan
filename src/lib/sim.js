// Simulasi posisi DLMM bentuk Spot (nilai sama per bin) dari riwayat harga dan fee pool per jam.
// Tiap jam awal di riwayat jadi satu percobaan: posisi dibuka di harga pembukaan jam itu, dibiarkan `hours` jam.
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

// px: [{ t, o, c }] per jam lama ke baru; fee: Map t -> fee LP pool jam itu (USD);
// binLiq: likuiditas pool per bin di sekitar harga (USD). Tanpa binLiq, porsi fee = setoran / TVL.
// rebal: tiap kali harga keluar range, posisi ditutup dan dibuka lagi berpusat di harga jam itu.
// Token yang perlu ditukar untuk membentuk posisi baru kena swapFee (persen); rugi harga posisi lama terkunci.
export function simulate({ px, fee, bs, n, side, dep, hours, binLiq = null, tvl = null, rebal = false, swapFee = 0 }) {
  const g = Math.log(1 + bs / 10000);
  const [lo, hi] = binRange(n, side);
  // Posisi satu sisi dibuka tepat di sebelah harga, jadi bin harga (0) bukan tanda keluar range.
  const bot = Math.min(lo, 0), top = Math.max(hi, 0);
  const shareOf = (v) => (binLiq > 0 ? v / n / (binLiq + v / n) : tvl > 0 ? v / (tvl + v) : 0);
  // Cetakan posisi untuk setoran `dep`: nilai tiap bin dalam token quote pada harga bin itu.
  const per = dep / n, L = [], q = [];
  let x0 = 0, y0 = 0;
  for (let k = lo; k <= hi; k++) {
    const qk = Math.exp(k * g);
    q.push(qk);
    if (k < 0) { L.push(per); y0 += per; }
    else if (k > 0) { L.push(per * qk); x0 += per; }
    else { L.push(per); x0 += per / 2; y0 += per / 2; }
  }
  const xTarget = x0 / dep;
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
  for (let i = 0; i + hours <= px.length; i++) {
    const p0 = px[i].o;
    if (!(p0 > 0)) continue;
    let pc = p0, s = 1, share = shareOf(dep);
    let f = 0, inH = 0, exitH = null, exitDir = 0, rb = 0, cost = 0;
    for (let h = i; h < i + hours; h++) {
      const c = px[h].c, k = Math.round(Math.log(c / pc) / g);
      if (k >= lo && k <= hi) { inH++; f += (fee.get(px[h].t) || 0) * share; }
      if (k >= bot && k <= top) continue;
      if (exitH == null) { exitH = h - i + 1; exitDir = k < bot ? -1 : 1; }
      if (!rebal || h === i + hours - 1) continue;
      const [v, xv] = value(s, c / pc), sw = Math.abs(xv / v - xTarget) * v * swapFee / 100;
      cost += sw; rb++;
      pc = c; s = (v - sw) / dep; share = shareOf(v - sw);
    }
    const R = px[i + hours - 1].c / p0;
    const [lp] = value(s, px[i + hours - 1].c / pc);
    runs.push({ fee: f, il: lp + cost - (x0 * R + y0), cost, rb, inR: inH / hours, exitH, exitDir });
  }
  if (!runs.length) return null;
  const d = hours / 24, N = runs.length;
  const avg = (fn) => runs.reduce((t, x) => t + fn(x), 0) / N;
  const ex = runs.filter((x) => x.exitH != null).map((x) => x.exitH).sort((a, b) => a - b);
  return {
    n: N, share: shareOf(dep),
    feeDay: avg((x) => x.fee) / d,
    ilDay: avg((x) => x.il) / d,
    costDay: avg((x) => x.cost) / d,
    rbDay: avg((x) => x.rb) / d,
    netDay: avg((x) => x.fee + x.il - x.cost) / d,
    win: avg((x) => (x.fee + x.il - x.cost > 0 ? 1 : 0)),
    inRange: avg((x) => x.inR),
    exited: ex.length / N,
    exitMed: ex.length ? ex[ex.length >> 1] : null,
    down: avg((x) => (x.exitDir < 0 ? 1 : 0)),
    up: avg((x) => (x.exitDir > 0 ? 1 : 0)),
  };
}
