<script>
  // Daftar pool (ikon token, nama, bin, TVL, angka kanan sesuai jenis daftar). rows null = kerangka memuat.
  // Dengan idBase, baris jadi option listbox untuk combobox PoolSearch (act = baris aktif keyboard).
  import { st, curOk, openPool } from "../lib/store.svelte.js";
  import { fmt } from "../lib/logic.js";

  let { rows, kind = "ramai", act = -1, idBase = null, label = null, onpick = null, onhover = null, n = 6 } = $props();

  const compact = (v) => (curOk() ? "Rp " : "$") + new Intl.NumberFormat(curOk() ? "id-ID" : "en-US", { notation: "compact", maximumFractionDigits: 1 }).format(curOk() ? v * st.FX.idr : v);
  const umur = (t) => { const h = Math.max(0, (Date.now() - t) / 3600000); return h < 1 ? Math.max(1, Math.round(h * 60)) + " mnt" : h < 48 ? Math.round(h) + " jam" : Math.round(h / 24) + " hari"; };
  const hue = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const mlab = $derived(kind === "recent" ? null : kind === "top" ? "Fee/TVL 24j" : kind === "baru" ? "Umur" : "Vol 24j");
  const mval = (p) => (kind === "top" ? fmt(p.ftr, p.ftr < 10 ? 2 : 1) + "%" : kind === "baru" ? umur(p.at) : compact(p.vol24));
  let bad = $state({});
  const pick = (p) => (onpick ? onpick(p) : openPool(p));
</script>

{#snippet tok(sym, mint)}
  {@const src = st.ic[mint]}
  {#if src && !bad[mint]}<i><img {src} alt="" loading="lazy" onerror={() => (bad = { ...bad, [mint]: true })} /></i>
  {:else}<i style="background:hsl({hue(sym)} 55% 42%)">{sym.slice(0, 1)}</i>{/if}
{/snippet}

<div class="bx">
  {#if mlab}<div class="hd" aria-hidden="true"><span>Pool · TVL</span><span>{mlab}</span></div>{/if}
  {#if rows == null}
    <ul class="ls mo-fade" aria-busy="true">
      {#each { length: n } as _}<li><div class="it"><span class="tk sk-box"></span><span class="nm"><b><span class="sk">TOKEN/SOL</span></b><small><span class="sk">Bin 100 · $00K</span></small></span>{#if mlab}<span class="mt num"><span class="sk" class:rk-pill={kind === "top"}>$00.0K</span></span>{/if}</div></li>{/each}
    </ul>
  {:else}
    <ul class="ls" data-mo="rows" id={idBase ? idBase + "list" : null} role={idBase ? "listbox" : null} aria-label={label}>
      {#each rows as p, i (p.addr)}
        <li id={idBase ? idBase + i : null} role={idBase ? "option" : null} aria-selected={idBase ? act === i : null}>
          <button type="button" class="it" tabindex={idBase ? -1 : 0} onclick={() => pick(p)} onpointerenter={(e) => onhover && e.pointerType === "mouse" && onhover(i)}>
            <span class="tk" aria-hidden="true">{@render tok(p.x, p.mx)}{@render tok(p.y, p.my)}</span>
            <span class="nm"><b>{p.x}/{p.y}{#if p.pro}<span class="pro">DLMM Pro</span>{/if}</b><small>{#if p.pro}Tick {p.bin || "?"} · {:else if p.bin}Bin {p.bin} · {/if}{compact(p.tvl)}</small></span>
            {#if mlab}<span class="mt num">{#if kind === "top"}<span class="rk-pill up">{mval(p)}</span>{:else}{mval(p)}{/if}</span>{:else}<span class="chev" aria-hidden="true">›</span>{/if}
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .bx { margin: 0 16px; border-radius: 16px; background: var(--pc-surface-1); overflow: hidden; overflow: clip; }
  .hd { display: flex; justify-content: space-between; padding: 10px 12px 2px; font-size: 11px; line-height: 14px; color: var(--pc-text-3); }
  .ls { list-style: none; margin: 0; padding: 0; }
  .ls li + li { box-shadow: inset 0 .5px 0 var(--pc-separator); }
  .it { width: 100%; display: flex; align-items: center; gap: 10px; min-height: 56px; padding: 8px 12px; border: 0; background: none; color: var(--pc-text); font: inherit; text-align: left; -webkit-tap-highlight-color: transparent; }
  button.it:active, [aria-selected="true"] .it { background: var(--pc-surface-2); }
  .tk { position: relative; flex: none; width: 44px; height: 28px; }
  .tk i { position: absolute; top: 0; width: 28px; height: 28px; border-radius: 50%; overflow: hidden; display: grid; place-items: center; font-style: normal; font-size: 12px; font-weight: 700; color: #fff; background: var(--pc-surface-3); box-shadow: 0 0 0 2px var(--pc-surface-1); }
  .tk i:first-child { left: 0; z-index: 1; }
  .tk i:last-child { left: 16px; }
  .tk.sk-box { border-radius: 14px; }
  .tk img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .nm { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
  .nm b { font-size: 15px; line-height: 20px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pro { display: inline-block; margin-left: 6px; font-size: 10px; font-weight: 650; letter-spacing: .02em; padding: 1px 6px; border-radius: 99px; vertical-align: 1px; }
  .nm small { font-size: 12px; line-height: 16px; color: var(--pc-text-2); white-space: nowrap; }
  .mt { flex: none; font-size: 15px; line-height: 20px; font-weight: 600; text-align: right; }
  .mt .rk-pill { font-size: 13px; line-height: 20px; }
  .chev { flex: none; font-size: 18px; line-height: 1; color: var(--pc-chevron); }
</style>
