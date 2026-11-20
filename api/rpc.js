// Proxy RPC Solana: key disimpan di env Vercel (SOLANA_RPC_URL), tidak pernah dikirim ke browser.
const OK = new Set(["getBalance", "getAccountInfo", "getTokenAccountsByOwner", "getTokenAccountBalance"]);
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST saja" });
  const url = process.env.SOLANA_RPC_URL;
  if (!url) return res.status(500).json({ error: "RPC belum diatur" });
  const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  if (!OK.has(b.method)) return res.status(400).json({ error: "method tidak diizinkan" });
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: b.method, params: b.params || [] }) });
    res.setHeader("cache-control", "no-store");
    res.status(r.status).json(await r.json());
  } catch (e) { res.status(502).json({ error: "RPC gagal" }); }
}
