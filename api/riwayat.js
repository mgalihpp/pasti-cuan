// Simpan / hapus baris laporan harian di data/history.json (lewat token GitHub di env, dikunci PIN).
import crypto from "node:crypto";
const REPO = process.env.GITHUB_REPO || "mgalihpp/pasti-cuan";
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest();
const gh = (path, opt = {}) => fetch(`https://api.github.com/repos/${REPO}/${path}`, { ...opt, headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: "application/vnd.github+json", "Content-Type": "application/json", "User-Agent": "pasti-cuan" } });
const n = (v) => (typeof v === "number" && isFinite(v) ? v : NaN);

function recompute(rows, from) {
  for (let i = Math.max(1, from); i < rows.length; i++) {
    const p = rows[i - 1], r = rows[i];
    r.usd = +(r.sol * r.price).toFixed(6);
    r.pnlD = +(r.usd - p.usd - (r.dep || 0)).toFixed(6);
    r.pnlT = +(p.pnlT + r.pnlD).toFixed(6);
  }
}
export default async function handler(req, res) {
  res.setHeader("cache-control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST saja" });
  if (!process.env.GITHUB_TOKEN || !process.env.APP_PIN) return res.status(503).json({ error: "Belum diatur: GITHUB_TOKEN dan APP_PIN" });
  let b; try { b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {}; } catch { return res.status(400).json({ error: "format salah" }); }
  if (!crypto.timingSafeEqual(sha(b.pin), sha(process.env.APP_PIN))) { await new Promise((r) => setTimeout(r, 800)); return res.status(401).json({ error: "PIN salah" }); }
  const FILE = b.acc === "pribadi" ? "data/pribadi/history.json" : "data/history.json";
  try {
    const g = await gh(`contents/${FILE}?ref=main`);
    if (!g.ok) throw new Error("gagal membaca data");
    const meta = await g.json(), rows = JSON.parse(Buffer.from(meta.content, "base64").toString("utf8"));
    const d = String(b.d || ""); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error("tanggal tidak valid");
    const i = rows.findIndex((r) => r.d === d); let msg, from;
    if (b.action === "delete") {
      if (i < 0) throw new Error("tanggal itu tidak ada"); if (rows.length < 3) throw new Error("data terlalu sedikit");
      rows.splice(i, 1); from = i; msg = `Hapus laporan ${d}`;
    } else if (b.action === "upsert") {
      const sol = n(b.sol), price = n(b.price), dep = b.dep ? n(b.dep) : 0;
      if (!(sol > 0) || !(price > 0) || isNaN(dep)) throw new Error("saldo, harga, atau setoran tidak valid");
      const row = { d, sol: +sol.toFixed(8), price: +price.toFixed(6), usd: 0, pnlD: 0, pnlT: 0, fee: i >= 0 ? rows[i].fee || 0 : 0, note: String(b.note || "").slice(0, 300) };
      if (dep) row.dep = +dep.toFixed(6);
      if (i >= 0) { rows[i] = row; from = i; } else { let at = rows.length; while (at > 0 && rows[at - 1].d > d) at--; rows.splice(at, 0, row); from = at; }
      msg = `Laporan ${d}: ${row.sol} SOL`;
    } else throw new Error("aksi tidak dikenal");
    recompute(rows, from);
    const p = await gh(`contents/${FILE}`, { method: "PUT", body: JSON.stringify({ message: msg, content: Buffer.from(JSON.stringify(rows, null, 1) + "\n").toString("base64"), sha: meta.sha, branch: "main" }) });
    if (!p.ok) throw new Error("gagal menyimpan (" + p.status + ")");
    res.status(200).json({ ok: true, rows });
  } catch (e) { res.status(400).json({ error: e.message || "gagal" }); }
}
