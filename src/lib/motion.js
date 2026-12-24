// Gerak yang butuh JS: masuk DAN keluar (transisi Svelte), plus animasi sekali jalan.
// Yang cuma masuk memakai kelas dan data-mo di motion.css.
import { quintOut } from "svelte/easing";
import { slide } from "svelte/transition";
import { prefersReducedMotion } from "svelte/motion";

const calm = () => prefersReducedMotion.current;
const make = (duration, css) => (node, { delay = 0, duration: d = duration, ...p } = {}) => ({
  delay, duration: d, easing: quintOut,
  css: calm() ? (t) => `opacity:${t}` : (t, u) => `opacity:${t};` + css(u, p),
});

// Menu dan kotak kecil: membesar dari pemicunya (atur transform-origin di CSS).
export const pop = make(240, (u) => `scale:${1 - 0.08 * u};filter:blur(${3 * u}px)`);
// Teks berganti di tempat.
export const swap = make(220, (u, { y = 6 }) => `translate:0 ${y * u}px;filter:blur(${3 * u}px)`);
// Digit berganti di tempat. Geserannya di bawah .25em supaya digit tidak keluar dari tinggi barisnya dan terpotong.
export const digit = make(320, (u, { y = 0.24 } = {}) => `translate:0 ${y * u}em`);

// Lembar yang naik dari tepi bawah layar.
export const rise = make(360, (u) => `translate:0 ${60 * u}%`);

// Bagian yang membuka dan menutup ruangnya sendiri. gap: jarak grid induk, ikut dilipat supaya tidak melompat.
export function fold(node, { gap = 0, duration = 280 } = {}) {
  if (calm()) return { duration: 0 };
  const s = slide(node, { duration, easing: quintOut });
  return { ...s, css: (t, u) => s.css(t, u) + `;opacity:${t}` + (gap ? `;margin-bottom:${-gap * u}px` : "") };
}

// Elemen yang isinya baru berganti muncul lagi dari buram.
export const blurIn = (el, px, duration) =>
  el.animate(calm() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, filter: `blur(${px}px)` }, { opacity: 1, filter: "blur(0)" }], { duration, easing: "ease-out" });

// Menahan gerak bagian yang masih di bawah layar (kelas mo-late di motion.css) sampai terlihat.
// Saat halamannya disembunyikan (lebar 0) ditahan lagi, jadi kunjungan berikutnya bergerak lagi.
export function late(el) {
  el.classList.add("mo-late");
  const io = new IntersectionObserver((list) => {
    const e = list[list.length - 1];
    if (e.isIntersecting) el.classList.add("seen");
    else if (!e.boundingClientRect.width) el.classList.remove("seen");
  }, { threshold: 0.15 });
  io.observe(el);
  return { destroy: () => io.disconnect() };
}

// Saldo disembunyikan atau ditampilkan: semua angka yang terlihat melebur ke bentuk barunya.
export function blurNumbers() {
  for (const el of document.querySelectorAll(".page.on .num, #sheet.on .num")) blurIn(el, 8, 380);
}

// Isi yang baru datang menggantikan kerangkanya: begitu kelas sk dilepas, teksnya muncul dari buram.
export function revealSkeletons(root) {
  const had = (s) => (s || "").split(" ").includes("sk");
  const mo = new MutationObserver((list) => {
    for (const m of list) if (had(m.oldValue) && !m.target.classList.contains("sk")) blurIn(m.target, 4, 420);
  });
  mo.observe(root, { subtree: true, attributeFilter: ["class"], attributeOldValue: true });
  return () => mo.disconnect();
}

// Kolom yang baru diisi otomatis berkedip sekali.
export function flashFields(...ids) {
  for (const id of ids) {
    document.getElementById(id)?.closest(".fd")?.animate([{ backgroundColor: "rgba(64, 156, 255, .35)" }, {}], { duration: 700, easing: "ease-out" });
  }
}

// Kolom yang isinya salah bergetar. Yang pertama difokus dan digulir ke tengah, jauh dari header, nav, dan keyboard.
export function shakeFields(...ids) {
  const els = ids.map((id) => document.getElementById(id)).filter(Boolean);
  const move = calm() ? [{ opacity: 0.4 }, {}] : [{}, { translate: "6px 0", offset: 0.28 }, { translate: "-6px 0", offset: 0.57 }, { translate: "4px 0", offset: 0.78 }, {}];
  for (const el of els) el.closest(".fd").animate(move, { duration: 300, easing: "ease-out" });
  els[0]?.focus({ preventScroll: true });
  els[0]?.closest(".fd").scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" });
}
