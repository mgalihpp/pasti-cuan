// Tambah / ubah / hapus transaksi partner. Menulis ke data/transaksi.json di GitHub lewat token milik pemilik repo.
// Env Vercel: GITHUB_TOKEN (fine-grained, Contents: write untuk repo ini saja), APP_PIN.
import crypto from "node:crypto";
const REPO = process.env.GITHUB_REPO || "mgalihpp/pasti-cuan";
const TIPE = ["Tambah", "Tarik", "Tarik semua"];
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest();
const num = (v) => (typeof v === "number" && isFinite(v) ? v : NaN);

function clean(r, pribadi) {
  const d = String(r.d || ""), nama = String(r.nama || "").trim(), tipe = String(r.tipe || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error("tanggal tidak valid");
  if (!nama || nama.length > 30) throw new Error("nama tidak valid");
  if (!TIPE.includes(tipe) || (pribadi && tipe === "Tarik semua")) throw new Error("tipe tidak valid");
  let usd = num(r.usd), harga = num(r.harga), saldo = num(r.saldo);
  if (!(Math.abs(usd) > 0) || !(harga > 0) || !(saldo > 0)) throw new Error("jumlah, harga, atau saldo tidak valid");
  usd = tipe === "Tambah" ? Math.abs(usd) : -Math.abs(usd);
  const out = { d, nama, tipe, usd: +usd.toFixed(6), harga: +harga.toFixed(6), saldo: +saldo.toFixed(8) };
  const c = String(r.catatan || "").trim().slice(0, 200);
  if (c) out.catatan = c;
  return out;
}
const gh = (path, opt = {}) => fetch(`https://api.github.com/repos/${REPO}/${path}`, { ...opt, headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: "application/vnd.github+json", "Content-Type": "application/json", "User-Agent": "pasti-cuan" } });

export default async function handler(req, res) {
  res.setHeader("cache-control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST saja" });
  if (!process.env.GITHUB_TOKEN || !process.env.APP_PIN) return res.status(503).json({ error: "Belum diatur: GITHUB_TOKEN dan APP_PIN" });
  let b; try { b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {}; } catch { return res.status(400).json({ error: "format salah" }); }
  if (!crypto.timingSafeEqual(sha(b.pin), sha(process.env.APP_PIN))) { await new Promise((r) => setTimeout(r, 800)); return res.status(401).json({ error: "PIN salah" }); }
  const pribadi = b.acc === "pribadi", FILE = pribadi ? "data/pribadi/transaksi.json" : "data/transaksi.json";
  try {
    const g = await gh(`contents/${FILE}?ref=main`);
    if (!g.ok) throw new Error("gagal membaca data");
    const meta = await g.json(), doc = JSON.parse(Buffer.from(meta.content, "base64").toString("utf8"));
    const rows = doc.rows;
    let msg;
    if (b.action === "add") {
      const r = clean(b.row, pribadi);
      if (!pribadi && r.tipe !== "Tambah" && !rows.some((x) => x.nama === r.nama)) throw new Error("nama partner tidak ditemukan");
      let at = rows.length; while (at > 0 && rows[at - 1].d > r.d) at--;
      rows.splice(at, 0, r); msg = `Transaksi: ${r.nama} ${r.tipe} ${r.usd}`;
    } else if (b.action === "update" || b.action === "delete") {
      const i = b.index, old = rows[i];
      if (!old || JSON.stringify(old) !== JSON.stringify(b.old)) throw new Error("data sudah berubah, muat ulang halaman");
      if (old.tipe === "Awal") throw new Error("baris awal tidak bisa diubah dari sini");
      if (b.action === "delete") { rows.splice(i, 1); msg = `Hapus transaksi: ${old.nama} ${old.tipe} ${old.usd}`; }
      else { const r = clean(b.row, pribadi); if (old.catatan && !r.catatan) delete r.catatan; rows[i] = r; msg = `Ubah transaksi: ${r.nama} ${r.tipe} ${r.usd}`; }
    } else throw new Error("aksi tidak dikenal");
    const p = await gh(`contents/${FILE}`, { method: "PUT", body: JSON.stringify({ message: msg, content: Buffer.from(JSON.stringify(doc, null, 1) + "\n").toString("base64"), sha: meta.sha, branch: "main" }) });
    if (!p.ok) throw new Error("gagal menyimpan (" + p.status + ")");
    res.status(200).json({ ok: true, rows });
  } catch (e) { res.status(400).json({ error: e.message || "gagal" }); }
}
