<div align="center">
  <img src="public/icons/icon-512.png" alt="Pasti Cuan" width="96" height="96">
  <h1>Pasti Cuan</h1>
  <p>Laporan posisi DLMM Meteora untuk partner dan wallet pribadi.</p>

  ![Svelte](https://img.shields.io/badge/Svelte_5-FF3E00?logo=svelte&logoColor=white)
  ![Vite](https://img.shields.io/badge/Vite_6-646CFF?logo=vite&logoColor=white)
  ![Solana](https://img.shields.io/badge/Solana-000000?logo=solana&logoColor=14F195)
  ![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)
</div>

## Overview

**DLMM** = *Dynamic Liquidity Market Maker*, jenis pool likuiditas di [Meteora](https://meteora.ag) (Solana).

Pasti Cuan adalah PWA mobile bergaya iOS gelap untuk memantau posisi DLMM: saldo, PnL harian, riwayat posisi, dan porsi tiap partner. Data live diambil dari Meteora, Jupiter, dan RPC Solana. Tampilan bisa dalam USD atau Rupiah.

## Fitur

- **Beranda**: ticker harga, saldo total, dan PnL hari ini secara live.
- **Posisi**: sebaran bin, posisi di dalam atau luar range, dan riwayat posisi.
- **Grafik**: harga SOL dan harga pool posisi (24 jam sampai 1 tahun), range posisi, volume, TVL, dan fee pool.
- **Analitik posisi**: fee yang kamu dapat (total, per hari, Fee/TVL dibanding pool, porsi fee pool), grafik volume dan fee 24J/7H/30H, serta sorotan jam ramai (WIB), hari ini dibanding biasanya, tren mingguan, hari tersibuk, dan peta hari × jam.
- **Simulasi LP**: kartu buka-tutup di halaman analitik pool. Masukkan setoran, jumlah bin, bentuk (Spot, Curve, Bid-Ask, bobotnya sama dengan SDK Meteora), sisi range (seimbang, di bawah, di atas harga), lama posisi, dan mode rebalance. Tanpa rebalance, range tetap selama posisi hidup. Dengan rebalance otomatis, posisi ditutup tiap kali harga keluar range lalu dibuka lagi di harga itu; token yang perlu ditukar kena tarif fee swap pool, dan rugi harga posisi lama ikut terkunci. Durasi 1 sampai 7 hari disimulasikan di setiap jam 30 hari terakhir; durasi 30 menit, 1 jam, dan 4 jam di setiap 5 menit selama 7 hari terakhir. Fee = fee LP pool per candle × (isi posisi di bin yang disentuh harga ÷ likuiditas pool per bin di jam itu). Likuiditas per jam dihitung dari volume ÷ jumlah bin yang dilewati harga, lalu dicocokkan ke isi bin sekarang dari chain, rugi harga dihitung terhadap hold. Hasilnya hasil bersih per hari dibanding hold beserta kisaran 95%-nya (percobaan yang berdekatan dihitung sebagai satu sampel per hari atau per lama posisi), persen percobaan yang menang dari hold, waktu dalam range, dan label Layak (batas bawah kisaran masih di atas nol) / Untung-untungan / Rugi vs hold. Kalau kamu punya posisi di pool itu, perkiraan model dibandingkan dengan fee 24 jam aslinya.
- **Tab Pool (akun pribadi)**: cari pool DLMM mana saja lewat nama token (`sol usdc`, `jup`) atau alamat token, plus daftar Ramai, Top performa (fee/TVL 24 jam, TVL minimal $10K), dan Terbaru dari API data Meteora. Ikon token dari API token Jupiter. Pool yang dibuka memakai halaman analitik yang sama; di Beranda kotak carinya membuka drawer.
- **Partner**: setoran, penarikan, dan bagian tiap partner.
- **Snapshot otomatis**: GitHub Actions mencatat data harian (08.05 WIB) dan intraday (tiap 30 menit) ke `data/`.

## Mulai

```bash
npm install
npm run dev     # server lokal
npm run build   # output ke dist/
```

Environment variable (Vercel dan GitHub Secrets):

| Variabel | Fungsi |
| --- | --- |
| `SOLANA_RPC_URL` | Endpoint RPC Solana |
| `APP_PIN` | PIN untuk menyimpan transaksi dan riwayat dari aplikasi. Salah 3 kali dari satu IP: terkunci 15 menit |
| `GITHUB_TOKEN` | Token fine-grained, *Contents: write* untuk repo ini |
| `GITHUB_REPO` | Opsional, default `mgalihpp/pasti-cuan` |

## Struktur

```
src/        aplikasi Svelte (komponen, store, logika)
api/        serverless function Vercel (data, kurs, rpc, riwayat, transaksi)
scripts/    snapshot.mjs untuk GitHub Actions
data/       history.json, intraday.json, transaksi.json
design/     design system dan prototipe
```

## Catat transaksi partner

`data/transaksi.json` adalah sumber tunggal untuk tab Partner dan PnL harian. Tambah satu baris:

```json
{"d":"2026-11-21","nama":"Faiz","tipe":"Tambah","usd":100,"harga":72.5,"saldo":11.4}
```

- `tipe`: `Tambah`, `Tarik` (usd negatif), atau `Tarik semua`.
- `harga`: harga SOL saat transaksi.
- `saldo`: saldo total SOL sesaat sebelum transaksi.
