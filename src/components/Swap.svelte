<script>
  // Label yang berganti di tempat: teks lama naik dan memudar, teks baru masuk dari bawah.
  // still: ganti langsung tanpa animasi (dipakai saat jari menyusuri grafik).
  import { swap } from "../lib/motion.js";
  let { text, still = false } = $props();
</script>

{#if still}{text}{:else}<span class="swp">{#key text}<span in:swap={{ delay: 70 }} out:swap={{ y: -6, duration: 130 }}>{text}</span>{/key}</span>{/if}

<style>
  .swp { display: inline-grid; }
  .swp > span { grid-area: 1 / 1; }
</style>
