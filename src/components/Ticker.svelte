<script>
  import { st, haveAll, totalSol, money, curName } from "../lib/store.svelte.js";
  import Roll from "./Roll.svelte";
  import { fmt } from "../lib/logic.js";

  const p = $derived(st.S.price);
  const have = $derived(haveAll());
  const tot = $derived(totalSol());
  const ok = $derived(st.S.ok.price && st.S.ok.rpc && st.S.ok.dl);
  const dir = $derived(st.S.prev == null ? "" : p > st.S.prev ? "flash-up" : p < st.S.prev ? "flash-dn" : "");
</script>

{#snippet item(label, value, c = "")}
  <div class="ti {ok ? 'live' : 'err'}"><span class="dot"></span>{label} <b class="num {c}"><Roll {value} /></b></div>
{/snippet}

{#snippet strip()}
  {@render item("SOL/" + curName(), p ? money(p) : "--", dir)}
  {@render item("Total saldo", have ? fmt(tot, 4) + " SOL" : "--")}
  {@render item("Nilai", have && p ? money(tot * p) : "--")}
  {#if st.last}{@render item("Laporan " + st.last.d.slice(5), fmt(st.last.sol, 3) + " SOL")}{/if}
{/snippet}

<div class="tick"><div class="track">{@render strip()}{@render strip()}</div></div>
