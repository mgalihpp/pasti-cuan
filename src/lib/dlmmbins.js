// Isi per bin posisi DLMM, dibaca langsung dari akun on-chain (PositionV2 + BinArray).
// Layout dari IDL resmi @meteora-ag/dlmm 1.9.14. API REST Meteora tidak memberi isi per bin.

export const DLMM_PROGRAM = "LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo";
const BINS_PER_ARRAY = 70;
const BIN_SIZE = 144; // amount_x u64, amount_y u64, price u128, liquidity_supply u128, ... (lihat IDL "Bin")
const BIN_ARRAY_HEAD = 56; // disc 8 + index i64 + version u8 + pad 7 + lb_pair 32
const POS_SHARES = 72; // disc 8 + lb_pair 32 + owner 32
const POS_LOWER = 7912; // + liquidity_shares 70*16 + reward_infos 70*48 + fee_infos 70*48

// ---------- base58 ----------
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function b58dec(s) {
  let n = 0n;
  for (const c of s) { const i = B58.indexOf(c); if (i < 0) throw new Error("b58"); n = n * 58n + BigInt(i); }
  const out = [];
  while (n > 0n) { out.unshift(Number(n & 255n)); n >>= 8n; }
  for (const c of s) { if (c !== "1") break; out.unshift(0); }
  return Uint8Array.from(out);
}
export function b58enc(b) {
  let n = 0n;
  for (const x of b) n = (n << 8n) | BigInt(x);
  let s = "";
  while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
  for (const x of b) { if (x !== 0) break; s = "1" + s; }
  return s;
}

// ---------- ed25519: cek titik ada di kurva (PDA harus di luar kurva) ----------
const P = 2n ** 255n - 19n;
const D = (-121665n * inv(121666n)) % P;
function mod(a) { const r = a % P; return r < 0n ? r + P : r; }
function pow(b, e) { let r = 1n; b = mod(b); while (e > 0n) { if (e & 1n) r = (r * b) % P; b = (b * b) % P; e >>= 1n; } return r; }
function inv(a) { return pow(a, P - 2n); }
export function onCurve(bytes) {
  let y = 0n;
  for (let i = 31; i >= 0; i--) y = (y << 8n) | BigInt(bytes[i]);
  y &= (1n << 255n) - 1n;
  if (y >= P) return false;
  const y2 = mod(y * y);
  const u = mod(y2 - 1n), v = mod(D * y2 + 1n);
  if (u === 0n) return true; // x = 0
  // x^2 = u/v harus residu kuadrat: (u/v)^((p-1)/2) == 1
  return pow(mod(u * inv(v)), (P - 1n) / 2n) === 1n;
}

async function sha256(parts) {
  const len = parts.reduce((t, p) => t + p.length, 0), buf = new Uint8Array(len);
  let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  return new Uint8Array(await crypto.subtle.digest("SHA-256", buf));
}
const enc = new TextEncoder();
export async function findPda(seeds, program) {
  const pid = b58dec(program), tag = enc.encode("ProgramDerivedAddress");
  for (let bump = 255; bump >= 0; bump--) {
    const h = await sha256([...seeds, Uint8Array.of(bump), pid, tag]);
    if (!onCurve(h)) return b58enc(h);
  }
  throw new Error("pda");
}
export function i64le(n) {
  let v = BigInt.asUintN(64, BigInt(n));
  const b = new Uint8Array(8);
  for (let i = 0; i < 8; i++) { b[i] = Number(v & 255n); v >>= 8n; }
  return b;
}
export const binArrayPda = (lbPair, idx) => findPda([enc.encode("bin_array"), b58dec(lbPair), i64le(idx)], DLMM_PROGRAM);

// ---------- dekode ----------
function uint(b, o, n) { let v = 0n; for (let i = n - 1; i >= 0; i--) v = (v << 8n) | BigInt(b[o + i]); return v; }
function i32(b, o) { return Number(BigInt.asIntN(32, uint(b, o, 4))); }
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export function decodePosition(b) {
  const lbPair = b58enc(b.subarray(8, 40));
  const lower = i32(b, POS_LOWER), upper = i32(b, POS_LOWER + 4);
  const w = upper - lower + 1;
  if (!(w > 0 && w <= BINS_PER_ARRAY)) return null; // posisi > 70 bin pakai data tambahan: belum didukung
  const shares = [];
  for (let i = 0; i < w; i++) shares.push(uint(b, POS_SHARES + i * 16, 16));
  return { lbPair, lower, upper, shares };
}
export function decodeBin(b, slot) {
  const o = BIN_ARRAY_HEAD + slot * BIN_SIZE;
  return { x: uint(b, o, 8), y: uint(b, o + 8, 8), supply: uint(b, o + 32, 16) };
}
export const arrIdx = (id) => Math.floor(id / BINS_PER_ARRAY);
export const BIN_SLOTS = BINS_PER_ARRAY;
// active_id (i32) di akun LbPair: disc 8 + static params 32 + variable params 32 + bump 1 + bin_step_seed 2 + pair_type 1.
export const lbPairActive = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength).getInt32(76, true);

// Isi mentah (satuan terkecil token) per bin untuk sekumpulan posisi. get(addr) -> Uint8Array | null.
export async function rawBins(posAddrs, get) {
  const pos = (await Promise.all(posAddrs.map(get))).map((b) => (b ? decodePosition(b) : null));
  if (!pos.length || pos.some((p) => !p)) return null;
  const pair = pos[0].lbPair;
  if (pos.some((p) => p.lbPair !== pair)) return null;
  const idxs = [...new Set(pos.flatMap((p) => [arrIdx(p.lower), arrIdx(p.upper)]))];
  const arrs = {};
  await Promise.all(idxs.map(async (i) => { arrs[i] = await get(await binArrayPda(pair, i)); }));
  if (idxs.some((i) => !arrs[i])) return null;
  const out = {};
  for (const p of pos) {
    p.shares.forEach((sh, k) => {
      const id = p.lower + k, a = arrIdx(id), bin = decodeBin(arrs[a], id - a * BINS_PER_ARRAY);
      if (!sh || !bin.supply) return;
      const r = out[id] || (out[id] = { x: 0n, y: 0n });
      r.x += (bin.x * sh) / bin.supply;
      r.y += (bin.y * sh) / bin.supply;
    });
  }
  return out;
}
export const accGetter = (rpc) => async (addr) => {
  const r = await rpc("getAccountInfo", [addr, { encoding: "base64", commitment: "confirmed" }]);
  return r?.value?.data?.[0] ? b64(r.value.data[0]) : null;
};
