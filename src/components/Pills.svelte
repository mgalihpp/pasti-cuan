<script>
  // Pilihan ringkas bergaya pil teks (dipakai grafik mode ringkas). items: [[label, value], ...]
  let { items, value, onpick, label = "", disabled = false } = $props();
</script>

<div class="pl" role="group" aria-label={label} class:dis={disabled}>
  {#each items as [l, v]}
    <button type="button" aria-pressed={v === value} tabindex={disabled ? -1 : 0} onclick={() => onpick(v)}>{l}</button>
  {/each}
</div>

<style>
  .pl { display: flex; gap: 2px; }
  .pl.dis { opacity: .4; pointer-events: none; }
  button { flex: 1; min-height: 36px; padding: 0 10px; border: 0; border-radius: 99px; background: transparent; color: var(--pc-text-2); font: inherit; font-size: 13px; font-weight: 600; white-space: nowrap; transition: background .2s, color .2s; }
  button[aria-pressed="true"] { background: var(--pc-surface-2); color: var(--pc-text); }
  button:focus-visible { outline: 2px solid var(--pc-primary); outline-offset: 1px; }
</style>
