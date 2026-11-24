<script>
  let { value = "" } = $props();
  const chars = $derived([...String(value)]);
</script>

<span class="roll" aria-label={value}>
  {#each chars as c, i (chars.length - i)}
    {#if c >= "0" && c <= "9"}
      <span class="d" aria-hidden="true"><span class="s" style="transform:translateY(-{+c * 10}%)">{#each [0,1,2,3,4,5,6,7,8,9] as n}<span>{n}</span>{/each}</span></span>
    {:else}
      <span aria-hidden="true">{c}</span>
    {/if}
  {/each}
</span>

<style>
  .roll { display: inline-flex; align-items: flex-start; line-height: 1.25; white-space: pre; font-variant-numeric: tabular-nums; }
  .d { display: inline-block; height: 1.25em; line-height: 1.25; overflow: hidden; vertical-align: top; }
  .s { display: flex; flex-direction: column; transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1); }
  .s > span { height: 1.25em; line-height: 1.25; }
  @media (prefers-reduced-motion: reduce) { .s { transition: none; } }
</style>
