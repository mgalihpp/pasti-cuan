<script>
  import { st, haveAll, totalSol, money, curName, mask } from "../lib/store.svelte.js";
  import Roll from "./Roll.svelte";
  import { fmt } from "../lib/logic.js";

  const p = $derived(st.S.price);
  const have = $derived(haveAll());
  const tot = $derived(totalSol());
  const ok = $derived(st.S.ok.price && st.S.ok.rpc && st.S.ok.dl);
  const dir = $derived(st.S.prev == null ? "" : p > st.S.prev ? "flash-up" : p < st.S.prev ? "flash-dn" : "");
</script>

{#snippet item(label, value, c = "", ld = false)}
  <div class="ti {ok ? 'live' : 'err'}"><span class="dot"></span>{label} <b class="num {c}"><span class:sk={ld} style:min-width={ld ? "56px" : null}><Roll {value} /></span></b></div>
{/snippet}

{#snippet strip()}
  {@render item("SOL/" + curName(), p ? money(p) : "--", dir, !p)}
  {@render item("Total saldo", have ? mask(fmt(tot, 4)) + " SOL" : "--", "", !have)}
  {@render item("Nilai", have && p ? mask(money(tot * p)) : "--", "", !(have && p))}
  {@render item("Laporan " + (st.last ? st.last.d.slice(5) : "00-00"), st.last ? mask(fmt(st.last.sol, 3)) + " SOL" : "0.000 SOL", "", !st.last)}
{/snippet}

<div class="tick"><div class="track">{@render strip()}{@render strip()}</div></div>
