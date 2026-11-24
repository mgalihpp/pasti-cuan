// Data riwayat dan transaksi langsung dari GitHub (selalu terbaru, tidak menunggu deploy Vercel).
const REPO = process.env.GITHUB_REPO || "mgalihpp/pasti-cuan";
const get = async (dir, f) => {
  const r = await fetch(`https://api.github.com/repos/${REPO}/contents/data/${dir}${f}?ref=main`, { headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: "application/vnd.github.raw+json", "User-Agent": "pasti-cuan" } });
  if (!r.ok) throw new Error(f + " " + r.status);
  return JSON.parse(await r.text());
};
const getOpt = async (dir, f) => { try { return await get(dir, f); } catch { return []; } };
export default async function handler(req, res) {
  res.setHeader("cache-control", "no-store");
  if (!process.env.GITHUB_TOKEN) return res.status(503).json({ error: "belum diatur" });
  const dir = (req.query && req.query.acc) === "pribadi" ? "pribadi/" : "";
  try {
    const [history, transaksi, intraday] = await Promise.all([get(dir, "history.json"), get(dir, "transaksi.json"), getOpt(dir, "intraday.json")]);
    res.status(200).json({ history, transaksi, intraday, at: Date.now() });
  } catch (e) { res.status(502).json({ error: "gagal membaca data" }); }
}
