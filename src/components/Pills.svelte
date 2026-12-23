<script>
  // Pilihan ringkas bergaya pil teks (dipakai grafik mode ringkas). items: [[label, value], ...]
  // Latar pil bergeser ke pilihan baru. Lebar tombol bisa berbeda, jadi posisinya diukur, bukan dihitung dari indeks.
  let { items, value, onpick, label = "", disabled = false } = $props();

  let box = $state(null);
  let at = $state(null); // { x, w } tombol terpilih; null = belum pernah terukur (halaman masih tersembunyi)
  let glide = $state(false); // penempatan pertama langsung di tempat, geserannya mulai dari pergantian berikutnya
  $effect(() => {
    void items; void value;
    const put = () => {
      const b = box.querySelector('[aria-pressed="true"]');
      if (!b?.offsetWidth) return;
      if (at) glide = true;
      if (at?.x !== b.offsetLeft || at?.w !== b.offsetWidth) at = { x: b.offsetLeft, w: b.offsetWidth };
    };
    const ro = new ResizeObserver(put);
    ro.observe(box);
    return () => ro.disconnect();
  });
</script>

<div class="pl" role="group" aria-label={label} class:dis={disabled} bind:this={box}>
  {#if at}<i class="th" class:glide style:width="{at.w}px" style:transform="translateX({at.x}px)" aria-hidden="true"></i>{/if}
  {#each items as [l, v]}
    <button type="button" aria-pressed={v === value} tabindex={disabled ? -1 : 0} onclick={() => onpick(v)}>{l}</button>
  {/each}
</div>

<style>
  .pl { position: relative; display: flex; gap: 2px; transition: opacity .25s; }
  .pl.dis { opacity: .4; pointer-events: none; }
  .th { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 99px; background: var(--pc-surface-2); }
  .th.glide { transition: transform .5s var(--mo-spring), width .5s var(--mo-spring); }
  button { position: relative; flex: 1; min-height: 36px; padding: 0 6px; border: 0; border-radius: 99px; background: transparent; color: var(--pc-text-2); font: inherit; font-size: 13px; font-weight: 600; white-space: nowrap; }
  button[aria-pressed="true"] { color: var(--pc-text); }
  button:focus-visible { outline: 2px solid var(--pc-primary); outline-offset: 1px; }
  @media (prefers-reduced-motion: reduce) { .th.glide { transition: none; } }
</style>
