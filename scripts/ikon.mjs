// Membuat ulang icon aplikasi di public/icons dari avatar piksel "pasti".
// Jalankan: npm run ikon
import { writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";
import { PIKSEL, pikselSvg } from "../src/lib/pixel.js";

const { pal, rows } = PIKSEL.pasti;
const OUT = new URL("../public/icons/", import.meta.url);

for (const [i, r] of rows.entries()) {
  if (r.length !== rows.length) throw new Error(`baris ${i}: ${r.length} piksel, harusnya ${rows.length}`);
  for (const c of r) if (!pal[c]) throw new Error(`baris ${i}: warna "${c}" tidak ada di palet`);
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]), len = Buffer.alloc(4), crc = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function png(size) {
  const n = rows.length, raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const c = pal[rows[Math.floor((y * n) / size)][Math.floor((x * n) / size)]];
    raw.writeUIntBE(parseInt(c.slice(1), 16), y * (size * 3 + 1) + 1 + x * 3, 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

writeFileSync(new URL("icon.svg", OUT), pikselSvg(PIKSEL.pasti) + "\n");
for (const s of [180, 192, 512]) writeFileSync(new URL(`icon-${s}.png`, OUT), png(s));
