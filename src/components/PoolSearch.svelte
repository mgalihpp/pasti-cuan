<script>
  // Kotak cari pool + hasilnya ("sol usdc", "jup", alamat token, atau alamat pool). Selama kosong,
  // yang tampil konten idle dari pemanggil. Dipakai inline di tab Pool dan di drawer Beranda.
  import { tick } from "svelte";
  import { findPools, openPool } from "../lib/store.svelte.js";
  import { fold, pop } from "../lib/motion.js";
  import PoolList from "./PoolList.svelte";

  let { idle, alwaysCancel = false, oncancel = null } = $props();

  const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
  let q = $state("");
  let hits = $state(null);
  let err = $state(false);
  let act = $state(-1);
  let foc = $state(false);
  let inp = $state(null);
  let wrap = $state(null);
  const term = $derived(q.trim().replace(/[/,]+/g, " ").replace(/\s+/g, " "));

  let tok = 0, deb = null;
  $effect(() => {
    const s = term;
    clearTimeout(deb);
    act = -1; hits = null; err = false;
    if (!s) return;
    // Ditunda sedikit supaya tidak satu request per huruf.
    deb = setTimeout(async () => {
      const my = ++tok;
      try { const r = await findPools(s); if (my === tok) hits = r; } catch (_) { if (my === tok) { hits = []; err = true; } }
    }, 280);
    return () => clearTimeout(deb);
  });

  export function focus() { inp.focus({ preventScroll: true }); }
  export function reset() { q = ""; inp?.blur(); }
  function cancel() { reset(); oncancel?.(); }
  function pick(p) { reset(); openPool(p); }
  function pickAddr() { const a = term; reset(); location.hash = "#grafik-" + a; }

  async function onKey(e) {
    if (e.key === "Escape") return cancel();
    const list = hits || [];
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!list.length) return;
      act = e.key === "ArrowDown" ? (act + 1) % list.length : (act - 1 + list.length) % list.length;
      await tick();
      wrap?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (act >= 0 && list[act]) pick(list[act]);
      else if (B58.test(term)) pickAddr();
      else if (list[0]) pick(list[0]);
    }
  }
</script>

<div class="cbar">
  <label class="fld">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
    <input bind:this={inp} bind:value={q} type="search" placeholder="Cari pool, misal sol usdc" aria-label="Cari pool"
      role="combobox" aria-expanded={!!term} aria-controls="ps-list" aria-autocomplete="list" aria-activedescendant={act >= 0 ? "ps-" + act : undefined}
      autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search"
      onkeydown={onKey} onfocus={() => (foc = true)} onblur={() => (foc = false)} />
    {#if q}<button type="button" class="clr" transition:pop={{ duration: 160 }} aria-label="Hapus teks" onpointerdown={(e) => e.preventDefault()} onclick={() => { q = ""; inp.focus(); }}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="m8.5 8.5 7 7m0-7-7 7" stroke="var(--pc-surface-1)" stroke-width="2" stroke-linecap="round"/></svg>
    </button>{/if}
  </label>
  <button type="button" class="cancel" class:on={alwaysCancel || foc || q} onpointerdown={(e) => e.preventDefault()} onclick={cancel} tabindex={alwaysCancel || foc || q ? 0 : -1}>Batal</button>
</div>

<div bind:this={wrap}>
  {#if !term}
    {@render idle()}
  {:else}
    {#if B58.test(term)}
      <button type="button" class="addr" transition:fold onclick={pickAddr}>Buka pool <span class="num">{term.slice(0, 4)}…{term.slice(-4)}</span><i aria-hidden="true">›</i></button>
    {/if}
    {#if hits && !hits.length}
      <p class="hint mo-blur">{err ? "Gagal mencari. Coba lagi sebentar." : "Tidak ada pool untuk “" + term + "”."}</p>
    {:else}
      <div class="res"><PoolList rows={hits} kind="cari" {act} idBase="ps-" label="Hasil pencarian" onpick={pick} onhover={(i) => (act = i)} /></div>
    {/if}
  {/if}
</div>

<style>
  .cbar { display: flex; align-items: center; padding: 4px 16px 10px; }
  .fld { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; height: 40px; padding: 0 8px; border-radius: 12px; background: var(--pc-surface-1); color: var(--pc-text-2); cursor: text; }
  .fld > svg { width: 17px; height: 17px; flex: none; transition: rotate .4s var(--mo-spring), color .2s; }
  .fld:focus-within > svg { rotate: -90deg; color: var(--pc-primary); }
  /* 17px: di bawah 16px Safari iOS memperbesar halaman saat input difokus. */
  .fld input { flex: 1; min-width: 0; height: 100%; background: none; border: 0; outline: 0; color: var(--pc-text); font: inherit; font-size: 17px; padding: 0; -webkit-appearance: none; appearance: none; }
  .fld input::placeholder { color: var(--pc-text-3); }
  .fld input::-webkit-search-cancel-button { display: none; }
  .clr { flex: none; width: 30px; height: 30px; margin-right: -6px; padding: 7px; border: 0; background: none; color: var(--pc-text-3); }
  .clr svg { width: 100%; height: 100%; display: block; }
  .cancel { flex: none; width: 0; min-height: 44px; padding: 0; overflow: hidden; border: 0; background: none; color: var(--pc-primary); font: inherit; font-size: 17px; white-space: nowrap; opacity: 0; transition: width .25s var(--pc-ease), padding .25s var(--pc-ease), opacity .2s; }
  .cancel.on { width: 64px; padding-left: 12px; opacity: 1; }
  .res { margin-top: 2px; }
  .addr { display: flex; align-items: center; gap: 6px; width: calc(100% - 32px); margin: 0 16px 12px; min-height: 50px; padding: 0 14px; border: 0; border-radius: 12px; background: var(--pc-surface-1); color: var(--pc-primary); font: inherit; font-size: 17px; text-align: left; }
  .addr i { margin-left: auto; font-style: normal; font-size: 22px; color: var(--pc-chevron); }
  .hint { margin: 32px 28px; text-align: center; color: var(--pc-text-2); font-size: 15px; line-height: 1.4; }
</style>
