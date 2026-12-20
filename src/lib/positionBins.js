// Sebaran bin yang sama untuk kartu posisi dan ringkasan Beranda.
export function positionBins(q, maxColumns = 36) {
  const bins = q?.bins || [];
  if (!bins.length) return null;
  const lo = Math.min(...bins.map((b) => b.lo));
  const hi = Math.max(...bins.map((b) => b.hi));
  const act = q.act ?? null;
  const out = act == null ? 0 : act < lo ? -1 : act > hi ? 1 : 0;
  const pad = out ? Math.max(2, Math.round((hi - lo + 1) * .12)) : 0;
  const a0 = Math.min(lo, act ?? lo) - (out < 0 ? pad : 0);
  const a1 = Math.max(hi, act ?? hi) + (out > 0 ? pad : 0);
  const per = Math.max(1, Math.ceil((a1 - a0 + 1) / maxColumns));
  const filled = new Set();
  for (const b of bins) for (let i = b.lo; i <= b.hi; i++) filled.add(i);
  let nY = 0, nX = 0;
  if (q.tok && act != null) for (const i of filled) { if (i <= act) nY++; if (i >= act) nX++; }
  const share = q.tok && act != null ? { y: nY ? q.tok.ys / nY : 0, x: nX ? q.tok.xs / nX : 0 } : null;
  const cols = [];
  for (let s = a0; s <= a1; s += per) {
    const e = Math.min(a1, s + per - 1);
    let f = 0, yv = 0, xv = 0;
    for (let i = s; i <= e; i++) {
      if (!filled.has(i)) continue;
      f++;
      if (q.lq) { const v = q.lq[i]; if (v) { yv += v.y; xv += v.x; } }
      else if (share) { if (i <= act) yv += share.y; if (i >= act) xv += share.x; }
    }
    let kind = !f ? "" : act == null ? "base" : e < act ? "quote" : s > act ? "base" : "mix", ys = 50;
    if (q.lq && f) kind = xv > 0 && yv > 0 ? "mix" : yv > 0 ? "quote" : xv > 0 ? "base" : "nil";
    if (kind === "mix" && (share || q.lq) && xv + yv > 0) {
      ys = (yv / (xv + yv)) * 100;
      if (ys < .5) kind = "base"; else if (ys > 99.5) kind = "quote";
    }
    cols.push({ s, e, kind, ys, v: xv + yv });
  }
  const vmax = q.lq ? Math.max(0, ...cols.map((c) => c.v)) : 0;
  const height = (c) => !vmax || !c.kind ? 100 : c.kind === "nil" ? 4 : Math.max(8, c.v / vmax * 100);
  const active = act == null ? null : ((Math.floor((act - a0) / per) + .5) / cols.length) * 100;
  return { cols, height, active, out, lo, hi, a0, a1, per };
}
