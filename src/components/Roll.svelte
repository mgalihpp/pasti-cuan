<script>
  import { digit } from "../lib/motion.js";
  // Angka beranimasi. Bawaan: digit lama memudar naik, digit baru muncul dari bawah (untuk angka yang bergerak sendiri).
  // Digit selalu utuh: tidak ada jendela yang memotongnya.
  // pop: digit yang berubah meloncat masuk (untuk angka yang berubah karena pilihan pengguna).
  // flash: warna hijau/merah sesaat saat nilainya naik/turun. still: ganti langsung tanpa animasi.
  let { value = "", pop = false, flash = !pop, still = false } = $props();
  const chars = $derived([...String(value)]);
  const num = (t) => {
    const m = String(t).match(/\d[\d.,]*/);
    if (!m || /\d\s*(rb|jt|[KMBT])/.test(t)) return null; // angka ringkas (12,3 jt): beda satuan tidak bisa dibandingkan
    const v = Number(m[0].replace(/\D/g, ""));
    return /[-−]/.test(String(t).slice(0, m.index)) ? -v : v;
  };
  let dir = $state("");
  let prev = null, timer;
  $effect(() => {
    if (!flash) return;
    const n = num(value);
    if (n != null && prev != null && n !== prev) {
      dir = n > prev ? "up" : "dn";
      clearTimeout(timer);
      timer = setTimeout(() => (dir = ""), 900);
    }
    if (n != null) prev = n;
  });
</script>

<span class="roll {dir}" class:pop class:still>
  <span class="vh">{value}</span>
  {#if pop}
    {#each chars as c, i (chars.length - i + c)}<span class="p" style:--r={i} aria-hidden="true">{c}</span>{/each}
  {:else}
    {#each chars as c, i (chars.length - i)}
      {#if c >= "0" && c <= "9"}
        <span class="d" style:--r={i} aria-hidden="true">{#key c}<span in:digit out:digit={{ y: -0.24, duration: 180 }}>{c}</span>{/key}</span>
      {:else}
        <span class="sym" style:--r={i} aria-hidden="true">{c}</span>
      {/if}
    {/each}
  {/if}
</span>

<style>
  .vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .roll { position: relative; transition: color 1.2s ease-out; display: inline-flex; align-items: flex-start; line-height: 1.25; white-space: pre; font-variant-numeric: tabular-nums; }
  .pop { line-height: inherit; }
  .d { display: inline-grid; }
  .d > span { grid-area: 1 / 1; }
  /* Digit muncul satu per satu hanya untuk angka utama halaman. Di semua angka sekaligus, pindah halaman jadi tersendat. */
  :global(:is(.rk-hero, .big)) .d { animation: rise-in .6s var(--mo-out) calc(var(--r) * 35ms) backwards; }
  .p { display: inline-block; animation: hop .5s var(--mo-spring) calc(var(--r) * 28ms) backwards; }
  .roll.up { color: #30d158; transition: none; }
  .roll.dn { color: #ff6961; transition: none; }
  /* Nama animasinya tetap: kalau dilepas lalu dipasang lagi, semua digit meloncat ulang saat jari diangkat. */
  .still .p { animation-duration: 0s; animation-delay: 0s; }
  @keyframes rise-in { from { opacity: 0; translate: 0 .24em; } }
  @keyframes hop { from { opacity: 0; translate: 0 .24em; scale: .7; filter: blur(2px); } }
  @media (prefers-reduced-motion: reduce) { :global(:is(.rk-hero, .big)) .d { animation: mo-fade .3s; } .p { animation: mo-fade .3s; } }
</style>
