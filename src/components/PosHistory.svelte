<script>
  // Riwayat posisi DLMM yang sudah ditutup (semua wallet akun, termasuk PDA HawkFi), dikelompokkan per hari WIB.
  import { st, mask, csgn, moreClosed } from "../lib/store.svelte.js";
  import { fmt, cls, tgl, wibToday } from "../lib/logic.js";

  const SHOW = 5; // baris per hari sebelum dilipat
  let open = $state({}); // hari yang dibuka penuh
  let bad = $state({}); // ikon token yang gagal dimuat

  const C = $derived(st.cl);
  const wib = (s) => new Date((s + 7 * 3600) * 1000).toISOString();
  const dayDiff = (d) => Math.round((Date.parse(wibToday()) - Date.parse(d)) / 864e5);
  const label = (d) => { const n = dayDiff(d); return n === 0 ? "Hari ini" : n === 1 ? "Kemarin" : n < 7 ? n + " hari lalu" : tgl(d, { weekday: "short", day: "numeric", month: "short" }); };
  const dur = (s) => { const m = Math.max(1, Math.round(s / 60)), h = Math.floor(m / 60), d = Math.floor(h / 24); return d ? d + "h " + (h % 24) + "j" : h ? h + "j " + (m % 60) + "m" : m + "m"; };
  const sol = (n, d = 4) => (n >= 0 ? "+" : "−") + fmt(Math.abs(n), d);

  const days = $derived.by(() => {
    const g = [];
    for (const x of C.list || []) {
      const d = wib(x.close).slice(0, 10);
      let e = g[g.length - 1];
      if (!e || e.d !== d) g.push((e = { d, rows: [], sol: 0, usd: 0, win: 0 }));
      e.rows.push(x); e.sol += x.sol; e.usd += x.usd; if (x.sol > 0) e.win++;
    }
    return g;
  });
  const sum = $derived((C.list || []).reduce((t, x) => ({ sol: t.sol + x.sol, usd: t.usd + x.usd, n: t.n + 1, win: t.win + (x.sol > 0 ? 1 : 0) }), { sol: 0, usd: 0, n: 0, win: 0 }));
</script>

{#snippet ico(x, k)}
  {@const src = x["i" + k]}
  {@const sym = x[k] || "?"}
  <i class={k}>{#if src && !bad[src]}<img {src} alt="" loading="lazy" onerror={() => (bad = { ...bad, [src]: true })} />{:else}{sym.slice(0, 1)}{/if}</i>
{/snippet}

<h2>Riwayat posisi{#if sum.n}<span class="h2n">{sum.n}</span>{/if}</h2>

{#if C.list == null}
  <div class="ph" aria-busy="true">
    <div class="sm"><span class="sk" style="width:46%;height:26px;display:block"></span></div>
    {#each [0, 1] as i (i)}<div class="day"><div class="dh"><span class="sk">Kemarin</span><span class="sk">+0.000 SOL</span></div>{#each [0, 1, 2] as j (j)}<div class="pr"><span class="sk" style="flex:1;height:30px"></span></div>{/each}</div>{/each}
  </div>
{:else}
  <div class="ph">
    <div class="sm">
      <div>
        <small>{C.days} hari terakhir</small>
        <b class="num {sum.n ? cls(sum.sol) : ''}">{sum.n ? mask(sol(sum.sol, 3)) : "0"}<span>&nbsp;SOL</span></b>
      </div>
      {#if sum.n}
        <div class="sr num">
          <span class={cls(sum.usd)}>{mask(csgn(sum.usd))}</span>
          <span class="mut">{sum.n} posisi · menang {fmt((sum.win / sum.n) * 100, 0)}%</span>
        </div>
      {/if}
    </div>

    {#each days as g (g.d)}
      <section class="day">
        <div class="dh">
          <span>{label(g.d)}{#if dayDiff(g.d) >= 1 && dayDiff(g.d) < 7}<em>{tgl(g.d, { day: "numeric", month: "short" })}</em>{/if}</span>
          <span class="num"><b class={cls(g.sol)}>{mask(sol(g.sol, 3))}</b><em>{mask(csgn(g.usd))}</em></span>
        </div>
        {#each open[g.d] ? g.rows : g.rows.slice(0, SHOW) as x (x.id)}
          <a class="pr" href={"https://app.meteora.ag/dlmm/" + x.pool} target="_blank" rel="noopener" aria-label="{x.x}/{x.y}, {sol(x.sol)} SOL">
            <span class="tk" aria-hidden="true">{@render ico(x, "x")}{@render ico(x, "y")}</span>
            <span class="pm">
              <b>{x.x}/{x.y}</b>
              <small class="num">{wib(x.close).slice(11, 16)} · {dur(x.close - x.open)}</small>
            </span>
            <span class="pv num">
              <b class={cls(x.sol)}>{mask(sol(x.sol))}</b>
              <small class={cls(x.sol)}>{mask((x.pct >= 0 ? "+" : "−") + fmt(Math.abs(x.pct), 2) + "%")}</small>
            </span>
          </a>
        {/each}
        {#if g.rows.length > SHOW}
          <button type="button" class="more" onclick={() => (open = { ...open, [g.d]: !open[g.d] })}>
            {open[g.d] ? "Ringkas" : "+" + (g.rows.length - SHOW) + " lainnya"}
          </button>
        {/if}
      </section>
    {:else}
      <div class="emp">Belum ada posisi ditutup</div>
    {/each}

    <button type="button" class="old" disabled={C.busy} onclick={moreClosed}>
      {#if C.busy}<span class="spin" aria-hidden="true"></span>Memuat…{:else}{C.err ? "Gagal memuat · coba lagi" : "Lihat 7 hari sebelumnya"}{/if}
    </button>
  </div>
{/if}

<style>
  .ph { margin: 0 16px; }
  .sm { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; background: var(--pc-surface-1); border-radius: 16px; padding: 14px 16px; }
  .sm small { display: block; font-size: 12px; color: var(--pc-text-2); }
  .sm b { display: block; font-size: 24px; font-weight: 650; margin-top: 2px; letter-spacing: -.3px; }
  .sm b span { font-size: 14px; font-weight: 500; color: var(--pc-text-2); }
  .sr { display: flex; flex-direction: column; align-items: flex-end; gap: 3px; font-size: 13px; white-space: nowrap; }
  .sr .mut { font-size: 12px; }

  .day { margin-top: 10px; background: var(--pc-surface-1); border-radius: 16px; overflow: hidden; }
  .dh { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; padding: 11px 16px 9px; font-size: 13px; font-weight: 600; color: var(--pc-text); border-bottom: .5px solid var(--pc-separator); }
  .dh em { font-style: normal; font-weight: 400; color: var(--pc-text-3); margin-left: 6px; }
  .dh .num { display: inline-flex; gap: 8px; align-items: baseline; }
  .dh .num b { font-weight: 600; }
  .dh .num em { margin: 0; font-size: 12px; font-weight: 500; color: var(--pc-text-3); }

  .pr { display: flex; align-items: center; gap: 10px; padding: 10px 16px; color: inherit; text-decoration: none; -webkit-tap-highlight-color: transparent; }
  .pr + .pr { box-shadow: inset 0 .5px 0 var(--pc-separator); }
  a.pr:active { background: var(--pc-surface-2); }
  .tk { position: relative; width: 34px; height: 22px; flex: none; }
  .tk i { overflow: hidden; position: absolute; top: 0; width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font: 700 10.5px/1 var(--pc-font); font-style: normal; color: #fff; box-shadow: 0 0 0 2px var(--pc-surface-1); }
  .tk .x { left: 0; z-index: 1; background: #6A4FE8; }
  .tk .y { left: 12px; background: linear-gradient(135deg, #9945FF, #14F195); }
  .tk :global(img) { width: 100%; height: 100%; object-fit: cover; display: block; }
  .pm { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .pm b { font-size: 15px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pm small, .pv small { font-size: 12px; color: var(--pc-text-2); margin-top: 2px; }
  .pv { display: flex; flex-direction: column; align-items: flex-end; white-space: nowrap; }
  .pv b { font-size: 15px; font-weight: 600; }
  .pv small.up { color: var(--pc-success); }
  .pv small.dn { color: var(--pc-destructive); }

  .more { display: block; width: 100%; border: 0; background: none; color: var(--pc-primary); font: 500 13px var(--pc-font); padding: 10px; box-shadow: inset 0 .5px 0 var(--pc-separator); cursor: pointer; }
  .emp { margin-top: 10px; background: var(--pc-surface-1); border-radius: 16px; padding: 18px 16px; text-align: center; font-size: 14px; color: var(--pc-text-2); }
  .old { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; margin-top: 10px; border: 0; border-radius: 14px; background: var(--pc-surface-1); color: var(--pc-primary); font: 500 14px var(--pc-font); padding: 12px; cursor: pointer; }
  .old:disabled { color: var(--pc-text-2); }
  .old:active:not(:disabled) { background: var(--pc-surface-2); }
  .spin { width: 13px; height: 13px; border-radius: 50%; border: 2px solid var(--pc-surface-3); border-top-color: var(--pc-text-2); animation: sp .8s linear infinite; }
  @keyframes sp { to { transform: rotate(360deg); } }
</style>
