<script>
  // Cari pool dari Beranda: kotak pemicu membuka drawer dari bawah. Drawer selalu ada di DOM dan inputnya
  // difokus langsung di handler ketuk, karena iOS hanya memunculkan keyboard kalau fokus terjadi di dalam gestur.
  import { st, loadIcons } from "../lib/store.svelte.js";
  import PoolList from "./PoolList.svelte";
  import PoolSearch from "./PoolSearch.svelte";

  // icon: pemicu berupa tombol bulat di header (di samping avatar); scrolled: ikut mengecil seperti avatar.
  let { icon = false, scrolled = false } = $props();
  let open = $state(false);
  let drEl = $state(null);
  let ps = $state(null);

  function show() {
    drEl.inert = false;
    ps.focus();
    open = true;
    document.body.style.overflow = "hidden";
    loadIcons(st.recent.flatMap((r) => [r.mx, r.my]));
  }
  function hide() {
    if (!open) return;
    open = false; drag = 0;
    ps.reset();
    document.body.style.overflow = "";
  }

  // Tarik pegangan ke bawah untuk menutup (mengikuti jari).
  let drag = $state(0), dragging = $state(false);
  let y0 = 0, t0 = 0;
  function gDown(e) { dragging = true; y0 = e.clientY; t0 = e.timeStamp; e.currentTarget.setPointerCapture(e.pointerId); }
  function gMove(e) { if (dragging) drag = Math.max(0, e.clientY - y0); }
  function gUp(e) {
    if (!dragging) return;
    dragging = false;
    if (drag > 120 || drag / Math.max(1, e.timeStamp - t0) > 0.6) hide(); else drag = 0;
  }
</script>

<svelte:window onhashchange={hide} />

{#if icon}
<button type="button" class="srb" class:sc={scrolled} onclick={show} aria-haspopup="dialog" aria-label="Cari pool">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
</button>
{:else}
<button type="button" class="trig" onclick={show} aria-haspopup="dialog">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
  <span>Cari pool, misal sol usdc</span>
</button>
{/if}

<div class="scrim" class:on={open} onclick={hide} aria-hidden="true"></div>
<div class="dr mo-gate" class:on={open} class:drag={dragging} style:--dy="{drag}px" bind:this={drEl} inert={!open} role="dialog" aria-modal="true" aria-label="Cari pool">
  <div class="grab" onpointerdown={gDown} onpointermove={gMove} onpointerup={gUp} onpointercancel={gUp} aria-hidden="true"><i></i></div>
  <div class="body" data-mo>
    <PoolSearch bind:this={ps} alwaysCancel oncancel={hide}>
      {#snippet idle()}
        {#if st.recent.length}
          <h3>Terakhir dibuka</h3>
          <PoolList rows={st.recent} kind="recent" />
        {:else}
          <p class="hint">Ketik nama token, misal <b>sol usdc</b> atau <b>jup</b>, atau tempel alamat token.</p>
        {/if}
      {/snippet}
    </PoolSearch>
  </div>
</div>

<style>
  .trig { display: flex; align-items: center; gap: 6px; width: calc(100% - 32px); height: 40px; margin: 0 16px 8px; padding: 0 8px; border: 0; border-radius: 12px; background: var(--pc-surface-1); color: var(--pc-text-3); font: inherit; font-size: 17px; text-align: left; -webkit-tap-highlight-color: transparent; }
  .trig svg { width: 17px; height: 17px; flex: none; color: var(--pc-text-2); }
  .trig:active { background: var(--pc-surface-2); }
  /* Sejajar avatar: avatar 38px di kanan, tombol ini 38px di kirinya dengan jarak 10px. */
  .srb { position: fixed; top: calc(var(--tick) + env(safe-area-inset-top) + 14px); right: calc(max(16px, calc(50vw - 224px)) + 48px); z-index: 41; width: 38px; height: 38px; padding: 0; border: 0; border-radius: 50%; background: var(--pc-surface-1); color: var(--pc-text); display: grid; place-items: center; transition: transform .15s, top .18s, width .18s, height .18s, right .18s; }
  .srb svg { width: 18px; height: 18px; }
  .srb.sc { top: calc(var(--tick) + env(safe-area-inset-top) + 7px); width: 30px; height: 30px; right: calc(max(16px, calc(50vw - 224px)) + 40px); }
  .srb.sc svg { width: 15px; height: 15px; }
  .srb:active { transform: scale(.92); background: var(--pc-surface-2); }

  .scrim { position: fixed; inset: 0; background: var(--pc-scrim); z-index: 69; opacity: 0; pointer-events: none; transition: opacity .3s; }
  .scrim.on { opacity: 1; pointer-events: auto; }
  .dr { position: fixed; left: 50%; bottom: 0; z-index: 70; width: 100%; max-width: 480px; height: 92vh; height: 92dvh; background: var(--pc-bg); border-radius: 14px 14px 0 0; box-shadow: var(--pc-shadow-sheet); display: flex; flex-direction: column; overflow: hidden;
    transform: translate(-50%, 100%); transition: transform .36s cubic-bezier(.22, 1, .36, 1); }
  .dr.on { transform: translate(-50%, var(--dy, 0)); }
  .dr.drag { transition: none; }
  .grab { padding: 8px 0 6px; display: grid; place-items: center; touch-action: none; cursor: grab; }
  .grab i { width: 36px; height: 5px; border-radius: 99px; background: var(--pc-chevron); display: block; }
  .body { flex: 1; overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; padding-bottom: calc(24px + env(safe-area-inset-bottom)); }
  h3 { margin: 8px 16px 6px; font-size: 13px; font-weight: 600; color: var(--pc-text-2); text-transform: uppercase; letter-spacing: .4px; }
  .hint { margin: 32px 28px; text-align: center; color: var(--pc-text-2); font-size: 15px; line-height: 1.4; }
  .hint b { color: var(--pc-text); font-weight: 600; }
</style>
