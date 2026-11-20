# Pasti Cuan
- `index.html`: app mobile. Ticker, saldo, dan baris hari ini selalu live dari Meteora, Jupiter, RPC Solana.
- `scripts/snapshot.mjs` + `.github/workflows`: mencatat 1 baris tiap 08.05 WIB ke `data/history.json`.
- `data/setoran.json`: catat modal masuk/keluar, contoh `[{"d":"2026-11-21","usd":-385}]` (negatif = tarik).
Hosting: Vercel, impor repo ini, Root Directory dibiarkan default.
