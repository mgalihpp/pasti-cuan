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
export function simulate({ px, fee, bs, n, side, dep, hours, binLiq = null, tvl = null }) {
  const g = Math.log(1 + bs / 10000);
  const [lo, hi] = binRange(n, side);
  const per = dep / n;
  const share = binLiq > 0 ? per / (binLiq + per) : tvl > 0 ? dep / (tvl + dep) : 0;
  // Nilai tiap bin dalam token quote pada harga bin itu (konstan selama posisi hidup).
  const L = [], q = [];
  let x0 = 0, y0 = 0;
  for (let k = lo; k <= hi; k++) {
    const qk = Math.exp(k * g);
    q.push(qk);
    if (k < 0) { L.push(per); y0 += per; }
    else if (k > 0) { L.push(per * qk); x0 += per; }
    else { L.push(per); x0 += per / 2; y0 += per / 2; }
  }
  const runs = [];
  for (let i = 0; i + hours <= px.length; i++) {
    const p0 = px[i].o;
    if (!(p0 > 0)) continue;
    let f = 0, inH = 0, exitH = null, exitDir = 0;
    for (let h = i; h < i + hours; h++) {
      const k = Math.round(Math.log(px[h].c / p0) / g);
      if (k >= lo && k <= hi) { inH++; f += (fee.get(px[h].t) || 0) * share; }
      else if (exitH == null) { exitH = h - i + 1; exitDir = k < lo ? -1 : 1; }
    }
    const r = px[i + hours - 1].c / p0, e = Math.round(Math.log(r) / g);
    let lp = 0;
    for (let j = 0; j < L.length; j++) {
      const k = lo + j;
      lp += k < e ? L[j] : k > e ? (L[j] / q[j]) * r : L[j] / 2 + (L[j] / 2 / q[j]) * r;
    }
    runs.push({ fee: f, il: lp - (x0 * r + y0), inR: inH / hours, exitH, exitDir });
  }
  if (!runs.length) return null;
  const d = hours / 24, N = runs.length;
  const avg = (fn) => runs.reduce((s, x) => s + fn(x), 0) / N;
  const ex = runs.filter((x) => x.exitH != null).map((x) => x.exitH).sort((a, b) => a - b);
  return {
    n: N, share,
    feeDay: avg((x) => x.fee) / d,
    ilDay: avg((x) => x.il) / d,
    netDay: avg((x) => x.fee + x.il) / d,
    win: avg((x) => (x.fee + x.il > 0 ? 1 : 0)),
    inRange: avg((x) => x.inR),
    exited: ex.length / N,
    exitMed: ex.length ? ex[ex.length >> 1] : null,
    down: avg((x) => (x.exitDir < 0 ? 1 : 0)),
    up: avg((x) => (x.exitDir > 0 ? 1 : 0)),
  };
}
