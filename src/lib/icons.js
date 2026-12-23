// SVG statis (tanpa data pengguna), dipakai lewat {@html}.
import { PIKSEL, pikselSvg } from "./pixel.js";

export const SPIN = '<svg class="sp" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-opacity=".25" stroke-width="3"/><path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';

export const IC_SOL = '<svg class="ic" viewBox="0 0 24 24"><path fill="url(#sg)" d="M6.6 3.5H21.5L17.9 7.5H3Z"/><path fill="url(#sg)" d="M3 9.5H17.9L21.5 13.5H6.6Z"/><path fill="url(#sg)" d="M6.6 15.5H21.5L17.9 19.5H3Z"/></svg>';

export const IC_USDC = '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#2775CA"/><path d="M8.2 5.6a7.2 7.2 0 0 0 0 12.8M15.8 5.6a7.2 7.2 0 0 1 0 12.8" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/><text x="12" y="16.3" text-anchor="middle" font-size="12" font-weight="700" font-family="Arial,sans-serif" fill="#fff">$</text></svg>';

export const AVS = { pasti: pikselSvg(PIKSEL.pasti), pribadi: pikselSvg(PIKSEL.pribadi) };

// Avatar mata uang (64x64, penuh seperti AVS).
export const AVC = {
  USD: '<svg viewBox="0 0 64 64"><defs><linearGradient id="gu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7df0a0"/><stop offset="1" stop-color="#1fbf5b"/></linearGradient></defs><rect width="64" height="64" fill="url(#gu)"/><circle cx="32" cy="32" r="20" fill="#e9fbef" stroke="#18a04c" stroke-width="2.5"/><text x="32" y="41" text-anchor="middle" font-size="28" font-weight="700" font-family="Arial,sans-serif" fill="#136b33">$</text></svg>',
  IDR: '<svg viewBox="0 0 64 64"><defs><linearGradient id="gi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a80"/><stop offset="1" stop-color="#e0283a"/></linearGradient></defs><rect width="64" height="64" fill="url(#gi)"/><circle cx="32" cy="32" r="20" fill="#fff1f0" stroke="#b81829" stroke-width="2.5"/><text x="32" y="40" text-anchor="middle" font-size="23" font-weight="700" font-family="Arial,sans-serif" fill="#a11222">Rp</text></svg>',
};

// Ikon tab bar (garis, 24x24).
export const NAV_ICON = {
  beranda: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 11.2 12 4l8.5 7.2V19a1.5 1.5 0 0 1-1.5 1.5h-4v-5.5h-6v5.5H5A1.5 1.5 0 0 1 3.5 19z"/></svg>',
  riwayat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  partner: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8.5" r="3.3"/><path d="M3 19.5c.7-3.2 3.1-5 6-5s5.3 1.8 6 5"/><path d="M16 5.5a3.1 3.1 0 0 1 0 6M18.2 14.8c1.7.6 2.9 2.3 3.3 4.7"/></svg>',
  pool: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16"/><rect x="5.5" y="11" width="3" height="6.5" rx="1"/><rect x="10.5" y="6.5" width="3" height="11" rx="1"/><rect x="15.5" y="9" width="3" height="8.5" rx="1"/></svg>',
  input: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
};
