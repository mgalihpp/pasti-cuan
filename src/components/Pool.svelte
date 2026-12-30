<script>
  // Tab Pool (akun pribadi): cari pool DLMM dan DLMM Pro lalu buka analitiknya di halaman grafik.
  // Kotak cari langsung di halaman; selama kosong tampil pool terakhir dibuka + daftar Ramai / Top performa / Terbaru.
  import { onMount } from "svelte";
  import { st, findPools, loadIcons, POOL_LISTS } from "../lib/store.svelte.js";
  import Pills from "./Pills.svelte";
  import PoolList from "./PoolList.svelte";
  import PoolSearch from "./PoolSearch.svelte";

  let kind = $state("ramai");
  let rows = $state(null);
  let err = $state(false);
  let tok = 0;
  async function load(k) {
    const my = ++tok;
    rows = null; err = false;
    try { const r = await findPools(k); if (my === tok) rows = r; } catch (_) { if (my === tok) { rows = []; err = true; } }
  }
  $effect(() => { load(kind); });
  onMount(() => loadIcons(st.recent.flatMap((r) => [r.mx, r.my])));
</script>

<PoolSearch>
  {#snippet idle()}
    {#if st.recent.length}
      <div class="rk-sec"><span>Terakhir dibuka<span class="n">{st.recent.length}</span></span></div>
      <PoolList rows={st.recent} kind="recent" />
    {/if}
    <div class="rk-sec"><span>Jelajahi</span></div>
    <div class="tabs"><Pills label="Daftar pool" items={POOL_LISTS.map((l) => [l[0], l[1]])} value={kind} onpick={(v) => (kind = v)} /></div>
    {#if rows && !rows.length}
      <div class="empty mo-pop">
        <p>{err ? "Gagal memuat daftar pool." : "Belum ada pool."}</p>
        {#if err}<button class="btn g" type="button" onclick={() => load(kind)}>Coba lagi</button>{/if}
      </div>
    {:else}
      <PoolList {rows} {kind} n={20} />
    {/if}
  {/snippet}
</PoolSearch>

<style>
  .tabs { margin: -2px 16px 8px; }
  .empty { display: flex; flex-direction: column; align-items: center; gap: 12px; margin: 32px 16px; color: var(--pc-text-2); font-size: 15px; }
  .empty p { margin: 0; }
  .empty .btn { width: auto; margin: 0; padding: 10px 18px; }
</style>
