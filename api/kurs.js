// Kurs USD ke IDR. Urutan: Yahoo Finance (hampir real-time), Coinbase, lalu open.er-api.com (harian). Tanpa API key.
const get = async (u) => {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 6000);
  try {
    const r = await fetch(u, { signal: c.signal, headers: { "User-Agent": "Mozilla/5.0" } });
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } finally { clearTimeout(t); }
};
const SOURCES = [
  async () => {
    const j = await get("https://query1.finance.yahoo.com/v8/finance/chart/USDIDR=X?interval=1m&range=1d");
    const m = j.chart.result[0].meta;
    return { idr: +m.regularMarketPrice, src: "Yahoo Finance", at: (m.regularMarketTime || 0) * 1000 || Date.now() };
  },
  async () => {
    const j = await get("https://api.coinbase.com/v2/exchange-rates?currency=USD");
    return { idr: +j.data.rates.IDR, src: "Coinbase", at: Date.now() };
  },
  async () => {
    const j = await get("https://open.er-api.com/v6/latest/USD");
    return { idr: +j.rates.IDR, src: "open.er-api.com (harian)", at: j.time_last_update_unix * 1000 };
  },
];
export default async function handler(req, res) {
  res.setHeader("cache-control", "public, s-maxage=60, stale-while-revalidate=300");
  for (const s of SOURCES) {
    try {
      const k = await s();
      if (k.idr > 0) return res.status(200).json(k);
    } catch (_) {}
  }
  res.status(502).json({ error: "kurs gagal dimuat" });
}
