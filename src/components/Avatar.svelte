<script module>
  const CEK = '<svg class="ck mo-cek" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" pathLength="1" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
</script>

<script>
  import { st, acc, updText, setCurrency } from "../lib/store.svelte.js";
  import { ACCS } from "../lib/logic.js";
  import { AVS, AVC } from "../lib/icons.js";
  import { buzz } from "../lib/ui.js";

  let { onSwitch, scrolled = false } = $props();
  let open = $state(false);
  let now = $state(Date.now());
  const upd = $derived(updText(now));
  const idrHint = $derived(st.FX.idr ? "Rupiah · 1 USD = Rp " + st.FX.idr.toLocaleString("id-ID", { maximumFractionDigits: 0 }) : "Rupiah · memuat kurs");

  // Tanpa jam ini umur data berhenti dihitung saat semua permintaan gagal, dan titiknya tetap hijau.
  $effect(() => {
    const iv = setInterval(() => (now = Date.now()), 5000);
    return () => clearInterval(iv);
  });

  function toggle() { open = !open; }
  function close() { open = false; }
  function pickAcc(id) { close(); if (id !== st.accId) { buzz(); onSwitch(id); } }
  function pickCur(c) { close(); setCurrency(c); }
</script>

<button class="avbtn" class:sc={scrolled} type="button" aria-label="Pilih akun" onclick={toggle}>{@html AVS[acc().id]}</button>
<div class="updl {upd.old ? 'old' : ''}" class:sc={scrolled} id="upd"></div>

<div id="avScrim" class:on={open} onclick={close} role="presentation"></div>
<div class="avmenu" class:on={open}>
  <div class="hd">Akun</div>
  {#each Object.values(ACCS) as a}
    <div class="it" role="button" tabindex="0" onclick={() => pickAcc(a.id)} onkeydown={(e) => e.key === "Enter" && pickAcc(a.id)}>
      <div class="c">{@html AVS[a.id]}</div>
      <div><b>{a.name}</b><small>{a.id === "pasti" ? "Dana partner" : "Wallet pribadi"}</small></div>
      {#if a.id === st.accId}{@html CEK}{/if}
    </div>
  {/each}
  <div class="hd">Mata uang</div>
  {#each [["USD", "Dolar AS", "$"], ["IDR", idrHint, "Rp"]] as [k, n, ic]}
    <div class="it" role="button" tabindex="0" onclick={() => pickCur(k)} onkeydown={(e) => e.key === "Enter" && pickCur(k)}>
      <div class="c">{@html AVC[k]}</div>
      <div><b>{k}</b><small>{n}</small></div>
      {#if st.cur === k}{@html CEK}{/if}
    </div>
  {/each}
  {#if upd.txt}<div class="ft">{upd.txt}</div>{/if}
</div>
