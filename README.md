# Pasti Cuan
- `src/`: app mobile (Svelte 5 + Vite, gaya iOS gelap; token di `src/app.css`). Ticker, saldo, dan baris hari ini live dari Meteora, Jupiter, RPC Solana. Build: `npm run build`, output `dist/`.
- `scripts/snapshot.mjs` + `.github/workflows`: mencatat 1 baris tiap 08.05 WIB ke `data/history.json`.
- `api/kurs.js`: kurs USD ke IDR untuk tampilan Rupiah (Yahoo Finance, lalu Coinbase, lalu open.er-api.com). Pilih mata uang di menu avatar.
- `data/transaksi.json`: buku setoran dan penarikan partner (sumber tunggal untuk tab Partner dan PnL harian).
  Tambah baris: `{"d":"2026-11-21","nama":"Faiz","tipe":"Tambah","usd":100,"harga":72.5,"saldo":11.4}`.
  `tipe`: Tambah, Tarik (usd negatif), atau Tarik semua. `saldo` = saldo total SOL sesaat sebelum transaksi, `harga` = harga SOL saat itu.
