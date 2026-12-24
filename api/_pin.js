// Pemeriksaan PIN untuk endpoint tulis, dengan batas percobaan per IP. Awalan "_" membuat Vercel tidak menjadikannya endpoint.
// Hitungan disimpan di memori: tiap function dan tiap instance menghitung sendiri, dan hilang saat instance mati.
import crypto from "node:crypto";
const MAKS = 3, KUNCI_MS = 15 * 60e3;
const gagal = new Map(); // ip -> { n, sampai }
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest();
const terkunci = (g, now) => ({ status: 429, error: `PIN salah ${MAKS} kali. Coba lagi dalam ${Math.ceil((g.sampai - now) / 60e3)} menit` });

// Hasil: null kalau PIN benar, selain itu { status, error }.
export async function tolakPin(req, pin) {
  const now = Date.now(), ip = req.headers["x-forwarded-for"] || "?";
  for (const [k, v] of gagal) if (v.sampai <= now) gagal.delete(k);
  const g = gagal.get(ip) || { n: 0, sampai: 0 };
  if (g.n >= MAKS) return terkunci(g, now);
  if (crypto.timingSafeEqual(sha(pin), sha(process.env.APP_PIN))) { gagal.delete(ip); return null; }
  // Dihitung sebelum jeda, supaya request paralel tidak lolos bersamaan.
  g.n++; g.sampai = now + KUNCI_MS; gagal.set(ip, g);
  if (g.n >= MAKS) return terkunci(g, now);
  await new Promise((r) => setTimeout(r, 800));
  return { status: 401, error: "PIN salah" };
}
