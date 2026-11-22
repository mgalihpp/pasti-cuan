// WCAG 2.x contrast ratios for the Pasti Cuan tokens. Run: node design/contrast-check.mjs
// Body text needs 4.5:1; large text and UI boundaries need 3:1. Disabled and decorative pairs are informational.

const lum = raw => {
  const hex = raw.replace('#', '');
  const c = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
};

const pairs = [
  // dark: text on backgrounds
  ['#FFFFFF', '000000', 'text on bg'],
  ['#FFFFFF', '1C1C1E', 'text on surface-1'],
  ['#FFFFFF', '2C2C2E', 'text on surface-2'],
  ['#A1A1A6', '000000', 'text-2 on bg'],
  ['#A1A1A6', '1C1C1E', 'text-2 on surface-1'],
  ['#A1A1A6', '2C2C2E', 'text-2 on surface-2'],
  ['#A1A1A6', '3A3A3C', 'text-2 on surface-3 (do not use)'],
  ['#409CFF', '000000', 'primary text on bg'],
  ['#409CFF', '1C1C1E', 'primary text on surface-1'],
  ['#409CFF', '2C2C2E', 'primary text on surface-2'],
  ['#FFFFFF', '0A6CDB', 'white on primary-fill button'],
  ['#FFFFFF', '0A84FF', 'white on OLD app button (fails)'],
  ['#FFFFFF', 'D70015', 'white on destructive-fill button'],
  ['#FFFFFF', 'FF453A', 'white on system red (fails, not used)'],
  ['#30D158', '000000', 'success on bg'],
  ['#30D158', '1C1C1E', 'success on surface-1'],
  ['#FF9F0A', '1C1C1E', 'warning on surface-1'],
  ['#FF6961', '000000', 'destructive text on bg'],
  ['#FF6961', '1C1C1E', 'destructive text on surface-1'],
  ['#FF6961', '2C2C2E', 'destructive text on surface-2'],
  ['#636366', '1C1C1E', 'text-3 disabled (exempt)'],
  ['#48484A', '1C1C1E', 'chevron decorative (exempt)'],
  // light
  ['#6E6E73', 'FFFFFF', 'light text-2 on surface-1'],
  ['#6E6E73', 'F2F2F7', 'light text-2 on bg'],
  ['#0A6CDB', 'FFFFFF', 'light primary text'],
  ['#1E7A34', 'FFFFFF', 'light success text'],
  ['#1E7A34', 'F2F2F7', 'light success text on bg'],
  ['#248A3D', 'FFFFFF', 'light success (old value, fails)'],
  ['#B25000', 'FFFFFF', 'light warning text'],
  ['#D70015', 'FFFFFF', 'light destructive text'],
];

const rows = pairs.map(([fg, bg, label]) => {
  const r = ratio(fg, bg);
  const need = /exempt|decorative/.test(label) ? 'info' : 4.5;
  const pass = need === 'info' ? '-' : (r >= need ? 'AA' : 'FAIL');
  return `${r.toFixed(2).padStart(6)}  ${pass.padEnd(5)} ${fg} on ${bg.startsWith('#') ? bg : '#' + bg}  ${label}`;
});
console.log(rows.join('\n'));
