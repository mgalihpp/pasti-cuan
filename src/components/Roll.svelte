<script>
  // Angka beranimasi. Bawaan: tiap digit bergulir seperti odometer (untuk angka yang bergerak sendiri).
  // pop: digit yang berubah meloncat masuk (untuk angka yang berubah karena pilihan pengguna).
  // flash: warna hijau/merah sesaat saat nilainya naik/turun. still: ganti langsung tanpa animasi.
  let { value = "", pop = false, flash = !pop, still = false } = $props();
  // Satu teks sepuluh baris, bukan sepuluh elemen: di layar bisa ada ratusan digit sekaligus.
  const DIGITS = "0\n1\n2\n3\n4\n5\n6\n7\n8\n9";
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
        <span class="d" aria-hidden="true"><span class="s" style:--r={i} style:transform="translateY(-{+c * 10}%)">{DIGITS}</span></span>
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
  .d { display: inline-block; height: 1.25em; line-height: 1.25; overflow: hidden; vertical-align: top; }
  .s { display: block; white-space: pre; transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1); }
  /* Gulungan masuk hanya untuk angka utama halaman. Di semua angka sekaligus, pindah halaman jadi tersendat. */
  :global(:is(.rk-hero, .big)) .s { animation: spin-up .85s var(--mo-out) calc(var(--r) * 35ms) backwards; }
  .p { display: inline-block; animation: hop .5s var(--mo-spring) calc(var(--r) * 28ms) backwards; }
  .roll.up { color: #30d158; transition: none; }
  .roll.dn { color: #ff6961; transition: none; }
  .still .s { transition: none; }
  /* Nama animasinya tetap: kalau dilepas lalu dipasang lagi, semua digit meloncat ulang saat jari diangkat. */
  .still .p { animation-duration: 0s; animation-delay: 0s; }
  @keyframes spin-up { from { opacity: 0; transform: translateY(0); } }
  @keyframes hop { from { opacity: 0; translate: 0 .5em; scale: .7; filter: blur(2px); } }
  @media (prefers-reduced-motion: reduce) { .s { transition: none; } :global(:is(.rk-hero, .big)) .s { animation: mo-fade .3s; } .p { animation: mo-fade .3s; } }
</style>
