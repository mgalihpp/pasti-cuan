// Bantuan kecil UI (getaran, pindah ke form koreksi).
import { st } from "./store.svelte.js";

export function buzz() {
  try { navigator.vibrate && navigator.vibrate(8); } catch (_) {}
}

// Isi form Input dari satu baris laporan lalu buka tab Input.
export function editInInput(r) {
  st.prefill = { d: r.d, sol: r.sol, price: r.price, dep: r.dep || 0, note: r.note || "" };
  location.hash = "#input";
}
