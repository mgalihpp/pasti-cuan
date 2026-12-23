// Teks yang tidak muat di kotaknya berjalan ke kiri lalu menyambung dari awal (ala UI game);
// yang muat diam. Pasang di elemen yang memotong isinya: <b use:marquee>…</b>.
// Isi elemen dipindah ke track [asli][salinan]; track digeser pakai transform agar halus.
const GAP = 24, SPEED = 32; // px, px/detik

export function marquee(el) {
  const tr = document.createElement("span");
  const inn = document.createElement("span");
  const cp = document.createElement("span");
  tr.className = "mq-tr";
  inn.className = "mq-in";
  cp.className = "mq-cp";
  cp.setAttribute("aria-hidden", "true");
  inn.append(...el.childNodes);
  tr.append(inn, cp);
  el.append(tr);

  let last = "off"; // teks yang muat tidak menyentuh DOM sama sekali
  const fit = () => {
    // Elemen tersembunyi (display:none) lebarnya 0: jangan diukur, tunggu ResizeObserver saat muncul.
    if (!el.getClientRects().length) return;
    const cs = getComputedStyle(el);
    const room = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const w = inn.getBoundingClientRect().width;
    const on = w - room > 1;
    if (on) cp.replaceChildren(...[...inn.childNodes].map((n) => n.cloneNode(true)));
    const key = on ? "on" + Math.round(w) : "off";
    if (key === last) return;
    last = key;
    el.classList.toggle("mq", on);
    if (!on) return cp.replaceChildren();
    const run = w + GAP;
    el.style.setProperty("--mq-x", `${-run}px`);
    el.style.setProperty("--mq-g", `${GAP}px`);
    el.style.setProperty("--mq-t", `${(run / SPEED / 0.75).toFixed(2)}s`); // 25% awal = jeda
  };
  const ro = new ResizeObserver(fit);
  ro.observe(el);
  ro.observe(inn);
  const mo = new MutationObserver(fit);
  mo.observe(inn, { childList: true, subtree: true, characterData: true });
  return { destroy: () => (ro.disconnect(), mo.disconnect()) };
}
