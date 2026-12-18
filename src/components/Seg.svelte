<script>
  // Segmented control dengan thumb bergeser. items: [[label, value], ...]
  import { marquee } from "../lib/marquee.js";
  let { items, value, onpick, small = false, disabled = false, label = "" } = $props();
  const idx = $derived(Math.max(0, items.findIndex((it) => it[1] === value)));
</script>

<div class="sg" class:sm={small} class:dis={disabled} role="group" aria-label={label} aria-disabled={disabled} style="--n:{items.length};--i:{idx}">
  <span class="sg-thumb" aria-hidden="true"></span>
  {#each items as [l, v]}
    <button type="button" aria-pressed={v === value} tabindex={disabled ? -1 : 0} onclick={() => onpick(v)} use:marquee>{l}</button>
  {/each}
</div>
