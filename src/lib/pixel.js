// Avatar piksel 24x24. Satu huruf = satu piksel, warnanya di `pal`; titik = latar.
// Dipakai avatar akun (icons.js) dan icon aplikasi (scripts/ikon.mjs).
export const PIKSEL = {
  // Bos berkacamata hitam, jas dan kalung emas.
  pasti: {
    pal: { k: "#17121f", ".": "#5b3df5", a: "#e0a070", A: "#b87446", h: "#2b2138", l: "#5d4b7d", s: "#1b2150", t: "#3f7bff", w: "#ffffff", c: "#20263f", C: "#141829", y: "#ffd23d", Y: "#d08a10", m: "#8c2f2f" },
    rows: [
      "........................",
      "........................",
      ".......kkkkkkkkkk.......",
      ".....kkhhhhhhhhhhkk.....",
      ".....khhllllhhhhhhk.....",
      ".....khllhhhhhhhhhk.....",
      ".....khhhhaaaaahhhk.....",
      ".....khhaaaaaaaahhk.....",
      ".....khaaaaaaaaaahk.....",
      ".....kkkkkkkkkkkkkk.....",
      "....kakwtskaakwtskAk....",
      "....kAkttskaakttskAk....",
      ".....kakkkaaAakkkAk.....",
      ".....kaaaaaAAaaaaAk.....",
      ".....kaaaaaaaamaAAk.....",
      "......kaaammmmAAAk......",
      ".......kkAAAAAAkk.......",
      ".........kAAAAk.........",
      ".......kwwAAAAwwk.......",
      ".....kkcwwyAAywwckk.....",
      "....kccccwwyywwccCCk....",
      "...kccccccwYYwccccCCk...",
      "...kccCccccyyccccCcCk...",
      "...kccCccccYYccccCcCk...",
    ],
  },
  // Anak muda ber-beanie dan hoodie.
  pribadi: {
    pal: { k: "#17121f", ".": "#22c98a", a: "#f8cfa4", A: "#dd9f72", h: "#5a3420", w: "#ffffff", b: "#ff5b3a", B: "#cf3a1e", d: "#ff8a63", D: "#dd5f3a", c: "#2f3654", C: "#1f2439", m: "#a8443c" },
    rows: [
      "........................",
      "........kkkkkkkk........",
      "......kkbbbbbbbBkk......",
      ".....kbbbbbbbbbbBBk.....",
      ".....kbbbbbbbbbbBBk.....",
      "....kddDddDddDddDDDk....",
      "....kddDddDddDddDDDk....",
      ".....khhahhaahhahhk.....",
      ".....khaaaaaaaaaahk.....",
      ".....kaahhhaaahhhAk.....",
      "....kaaawkaaaawkaaAk....",
      "....kAaawkaaaawkaAAk....",
      ".....kaaaaaaAaaaaAk.....",
      ".....kaaaaaAAaaaaAk.....",
      ".....kaaaaaaamaaAAk.....",
      "......kaammmmaAAAk......",
      ".......kkAAAAAAkk.......",
      ".........kAAAAk.........",
      ".......kkccAAcckk.......",
      ".....kkccwccccwcckk.....",
      "....kccccwccccwccCCk....",
      "...kcccccwccccwcccCCk...",
      "...kccCccwcccccccCcCk...",
      "...kccCccccccccccCcCk...",
    ],
  },
};

// Piksel sewarna yang bersebelahan digabung per baris supaya SVG-nya kecil.
export function pikselSvg({ pal, rows }) {
  const d = {};
  rows.forEach((row, y) => {
    for (const m of row.matchAll(/([^.])\1*/g)) d[m[1]] = (d[m[1]] || "") + `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" shape-rendering="crispEdges"><rect width="24" height="24" fill="${pal["."]}"/>${Object.entries(d).map(([c, p]) => `<path fill="${pal[c]}" d="${p}"/>`).join("")}</svg>`;
}
