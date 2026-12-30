// DLMM Pro (program terpisah dari DLMM biasa). Tick 0,01%, range [lower, upper).
export const PROAPI = "https://dlmm-pro.datapi.meteora.ag/";

const n = (v) => (v != null && isFinite(+v) ? +v : null);

export function proPool(j) {
  return {
    pro: true,
    x: j.token_x?.symbol, y: j.token_y?.symbol, px: +j.current_price || null,
    bin: j.pool_config?.tick_spacing,
    vol24: n(j.volume?.["24h"]), vol1: n(j.volume?.["1h"]), tvl: n(j.tvl), fee24: n(j.fees?.["24h"]),
    apr: n(j.apr), volAll: n(j.cumulative_metrics?.volume), at: n(j.created_at),
    dx: j.token_x?.decimals, dy: j.token_y?.decimals, ux: n(j.token_x?.price), uy: n(j.token_y?.price),
    swapFee: j.volume?.["24h"] > 0 && j.fees?.["24h"] > 0 ? ((j.fees["24h"] + (j.protocol_fees?.["24h"] || 0)) / j.volume["24h"]) * 100 : n(j.pool_config?.base_fee_pct) || 0,
    mx: j.token_x?.address, my: j.token_y?.address,
  };
}

export const proRow = (j) => ({
  addr: j.address, pro: true, x: j.token_x?.symbol || "?", y: j.token_y?.symbol || "?", mx: j.token_x?.address, my: j.token_y?.address,
  bin: j.pool_config?.tick_spacing, tvl: +j.tvl || 0, vol24: +j.volume?.["24h"] || 0, ftr: +j.fee_tvl_ratio?.["24h"] || 0, at: j.created_at,
});

// Range Pro upper eksklusif. Kartu dan grafik memakai batas inklusif, sama seperti bin DLMM biasa.
export function proBins(ps) {
  const bins = [];
  for (const p of ps || []) {
    const ranges = (p.current_ranges || []).length ? p.current_ranges : p.opening_ranges || [];
    for (const r of ranges) {
      if (r.liquidity === 0 || r.lower_tick_id == null || r.upper_tick_id == null) continue;
      const lo = r.lower_tick_id, hi = r.upper_tick_id - 1;
      if (hi < lo) continue;
      bins.push({ lo, hi, out: !!p.out_of_range, minP: +r.min_price, maxP: +r.max_price });
    }
  }
  return bins;
}

export function proTok(ps) {
  const sum = (pick) => (ps || []).reduce((t, x) => t + (+(pick(x.unrealized_pnl) || 0)), 0);
  const got = (ps || []).some((x) => x.unrealized_pnl?.balance_token_x || x.unrealized_pnl?.balance_token_y);
  if (!got) return null;
  return {
    x: sum((u) => u?.balance_token_x?.amount), xs: sum((u) => u?.balance_token_x?.amount_sol),
    y: sum((u) => u?.balance_token_y?.amount), ys: sum((u) => u?.balance_token_y?.amount_sol),
    fx: sum((u) => u?.unclaimed_fee_token_x?.amount), fxs: sum((u) => u?.unclaimed_fee_token_x?.amount_sol),
    fy: sum((u) => u?.unclaimed_fee_token_y?.amount), fys: sum((u) => u?.unclaimed_fee_token_y?.amount_sol),
  };
}
