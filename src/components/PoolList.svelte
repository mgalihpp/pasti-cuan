<script>
  // Daftar pool (ikon token, nama, bin, TVL, angka kanan sesuai jenis daftar). rows null = kerangka memuat.
  // Dengan idBase, baris jadi option listbox untuk combobox PoolSearch (act = baris aktif keyboard).
  import { st, curOk, openPool } from "../lib/store.svelte.js";
  import { fmt } from "../lib/logic.js";

  let { rows, kind = "ramai", act = -1, idBase = null, label = null, onpick = null, onhover = null, n = 6 } = $props();

  const compact = (v) => (curOk() ? "Rp " : "$") + new Intl.NumberFormat(curOk() ? "id-ID" : "en-US", { notation: "compact", maximumFractionDigits: 1 }).format(curOk() ? v * st.FX.idr : v);
  const umur = (t) => { const h = Math.max(0, (Date.now() - t) / 3600000); return h < 1 ? Math.max(1, Math.round(h * 60)) + " mnt" : h < 48 ? Math.round(h) + " jam" : Math.round(h / 24) + " hari"; };
  const hue = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const meta = (p) => (kind === "recent" ? null : kind === "top" ? ["Fee/TVL 24j", fmt(p.ftr, p.ftr < 10 ? 2 : 1) + "%"] : kind === "baru" ? ["Umur", umur(p.at)] : ["Vol 24j", compact(p.vol24)]);
  let bad = $state({});
  const pick = (p) => (onpick ? onpick(p) : openPool(p));
</script>

{#snippet tok(sym, mint)}
  {@const src = st.ic[mint]}
  {#if src && !bad[mint]}<i><img {src} alt="" loading="lazy" onerror={() => (bad = { ...bad, [mint]: true })} /></i>
  {:else}<i style="background:hsl({hue(sym)} 55% 42%)">{sym.slice(0, 1)}</i>{/if}
{/snippet}

{#if rows == null}
  <ul class="ls" aria-busy="true">
    {#each { length: n } as _}<li><div class="it"><span class="tk sk-box"></span><span class="nm"><b class="sk">TOKEN/SOL</b><small class="sk">Bin 100 · TVL $00K</small></span></div></li>{/each}
  </ul>
{:else}
  <ul class="ls" id={idBase ? idBase + "list" : null} role={idBase ? "listbox" : null} aria-label={label}>
    {#each rows as p, i (p.addr)}
      {@const m = meta(p)}
      <li id={idBase ? idBase + i : null} role={idBase ? "option" : null} aria-selected={idBase ? act === i : null}>
        <button type="button" class="it" tabindex={idBase ? -1 : 0} onclick={() => pick(p)} onpointerenter={(e) => onhover && e.pointerType === "mouse" && onhover(i)}>
          <span class="tk" aria-hidden="true">{@render tok(p.x, p.mx)}{@render tok(p.y, p.my)}</span>
          <span class="nm"><b>{p.x}/{p.y}</b><small>{#if p.bin}Bin {p.bin} · {/if}TVL {compact(p.tvl)}</small></span>
          {#if m}<span class="mt num"><small>{m[0]}</small>{m[1]}</span>{/if}
          <span class="chev" aria-hidden="true">›</span>
        </button>
      </li>
    {/each}
  </ul>
{/if}

<style>
  .ls { list-style: none; margin: 0 16px; padding: 0; border-radius: 12px; background: var(--pc-surface-1); overflow: hidden; }
  .ls li + li { border-top: .5px solid var(--pc-separator); }
  .it { width: 100%; display: flex; align-items: center; gap: 12px; min-height: 60px; padding: 8px 10px 8px 14px; border: 0; background: none; color: var(--pc-text); font: inherit; text-align: left; -webkit-tap-highlight-color: transparent; }
  button.it:active, [aria-selected="true"] .it { background: var(--pc-surface-2); }
  .tk { position: relative; flex: none; width: 48px; height: 32px; }
  .tk i { position: absolute; top: 0; width: 32px; height: 32px; border-radius: 50%; overflow: hidden; display: grid; place-items: center; font-style: normal; font-size: 13px; font-weight: 700; color: #fff; background: var(--pc-surface-3); box-shadow: 0 0 0 2px var(--pc-surface-1); }
  .tk i:first-child { left: 0; z-index: 1; }
  .tk i:last-child { left: 16px; }
  .tk img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .nm { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .nm b { font-size: 17px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .nm small, .mt small { font-size: 13px; color: var(--pc-text-2); white-space: nowrap; }
  .mt { flex: none; display: flex; flex-direction: column; align-items: flex-end; gap: 2px; font-size: 15px; font-weight: 600; }
  .chev { flex: none; font-size: 22px; line-height: 1; color: var(--pc-chevron); }
</style>
