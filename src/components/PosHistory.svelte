<script>
  // Isi drawer riwayat posisi: posisi DLMM yang sudah ditutup (semua wallet akun, termasuk PDA HawkFi),
  // dikelompokkan per hari WIB. Judul hari menempel di atas saat digulir.
  import { st, mask, csgn, moreClosed, closedDays, closedSum, wibAt } from "../lib/store.svelte.js";
  import { fmt, cls, tgl, wibToday } from "../lib/logic.js";

  let bad = $state({}); // ikon token yang gagal dimuat

  const C = $derived(st.cl);
  const days = $derived(closedDays());
  const sum = $derived(closedSum());
  const dayDiff = (d) => Math.round((Date.parse(wibToday()) - Date.parse(d)) / 864e5);
  const label = (d) => { const n = dayDiff(d); return n === 0 ? "Hari ini" : n === 1 ? "Kemarin" : n < 7 ? n + " hari lalu" : tgl(d, { weekday: "long" }); };
  const dur = (s) => { const m = Math.max(1, Math.round(s / 60)), h = Math.floor(m / 60), d = Math.floor(h / 24); return d ? d + "h " + (h % 24) + "j" : h ? h + "j " + (m % 60) + "m" : m + "m"; };
  const sol = (n, d = 4) => (n >= 0 ? "+" : "−") + fmt(Math.abs(n), d);
</script>

{#snippet ico(x, k)}
  {@const src = x["i" + k]}
  {@const sym = x[k] || "?"}
  <i class={k}>{#if src && !bad[src]}<img {src} alt="" loading="lazy" onerror={() => (bad = { ...bad, [src]: true })} />{:else}{sym.slice(0, 1)}{/if}</i>
{/snippet}

{#if C.list == null}
  <div class="top" aria-busy="true"><span class="sk" style="width:50%;height:30px;display:block"></span></div>
  {#each [0, 1] as i (i)}
    <div class="dh"><span class="sk">Kemarin</span><span class="sk">+0.000</span></div>
    <div class="card">{#each [0, 1, 2] as j (j)}<div class="pr"><span class="sk" style="flex:1;height:32px"></span></div>{/each}</div>
  {/each}
{:else}
  <div class="top">
    <small>{C.days} hari terakhir</small>
    <div class="tb">
      <b class="num {sum.n ? cls(sum.sol) : ''}">{sum.n ? mask(sol(sum.sol, 3)) : "0"}<span>&nbsp;SOL</span></b>
      {#if sum.n}<span class="num {cls(sum.usd)}">{mask(csgn(sum.usd))}</span>{/if}
    </div>
    {#if sum.n}
      <div class="chips num">
        <span>{sum.n} posisi</span>
        <span><i class="up"></i>{sum.win} profit</span>
        <span><i class="dn"></i>{sum.n - sum.win} rugi</span>
      </div>
    {/if}
  </div>

  {#each days as g (g.d)}
    <section>
      <div class="dh">
        <div>
          <b>{label(g.d)}</b>
          <small>{tgl(g.d, { day: "numeric", month: "short" })} · {g.rows.length} posisi</small>
        </div>
        <div class="num dr">
          <b class={cls(g.sol)}>{mask(sol(g.sol, 3))}</b>
          <small>{mask(csgn(g.usd))}</small>
        </div>
      </div>
      <div class="card">
        {#each g.rows as x (x.id)}
          <a class="pr" href={"https://app.meteora.ag/dlmm/" + x.pool} target="_blank" rel="noopener" aria-label="{x.x}/{x.y}, {sol(x.sol)} SOL">
            <span class="tk" aria-hidden="true">{@render ico(x, "x")}{@render ico(x, "y")}</span>
            <span class="pm">
              <b>{x.x}/{x.y}</b>
              <small class="num">{wibAt(x.close).slice(11, 16)} · {dur(x.close - x.open)}</small>
            </span>
            <span class="pv num">
              <b class={cls(x.sol)}>{mask(sol(x.sol))}</b>
              <small class={cls(x.sol)}>{mask((x.pct >= 0 ? "+" : "−") + fmt(Math.abs(x.pct), 2) + "%")}</small>
            </span>
          </a>
        {/each}
      </div>
    </section>
  {:else}
    <div class="card emp">Belum ada posisi ditutup</div>
  {/each}

  <button type="button" class="old" disabled={C.busy} onclick={moreClosed}>
    {#if C.busy}<span class="spin" aria-hidden="true"></span>Memuat…{:else}{C.err ? "Gagal memuat · coba lagi" : "Lihat 7 hari sebelumnya"}{/if}
  </button>
{/if}

<style>
  .top { margin: 4px 16px 0; padding: 16px; background: var(--pc-surface-1); border-radius: 16px; }
  .top small { font-size: 12px; color: var(--pc-text-2); }
  .tb { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-top: 2px; }
  .tb b { font-size: 28px; font-weight: 650; letter-spacing: -.4px; }
  .tb b span { font-size: 15px; font-weight: 500; color: var(--pc-text-2); }
  .tb > span { font-size: 15px; font-weight: 500; }
  .chips { display: flex; gap: 6px; margin-top: 12px; flex-wrap: wrap; }
  .chips span { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; padding: 5px 10px; border-radius: 99px; background: var(--pc-surface-2); color: var(--pc-text-2); }
  .chips i { width: 6px; height: 6px; border-radius: 50%; }
  .chips i.up { background: var(--pc-success); }
  .chips i.dn { background: var(--pc-destructive); }

  /* Judul hari menempel di atas area gulir drawer. */
  .dh { position: sticky; top: 0; z-index: 2; display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 18px 32px 8px; background: var(--pc-bg); }
  .dh > div { display: flex; flex-direction: column; min-width: 0; }
  .dh b { font-size: 15px; font-weight: 600; color: var(--pc-text); }
  .dh small { font-size: 12px; color: var(--pc-text-3); margin-top: 1px; }
  .dr { align-items: flex-end; }
  .dr b.up { color: var(--pc-success); }
  .dr b.dn { color: var(--pc-destructive); }

  .card { margin: 0 16px; background: var(--pc-surface-1); border-radius: 16px; overflow: hidden; }
  .pr { position: relative; display: flex; align-items: center; gap: 12px; padding: 11px 16px; color: inherit; text-decoration: none; -webkit-tap-highlight-color: transparent; }
  .pr + .pr::before { content: ""; position: absolute; left: 62px; right: 0; top: 0; height: .5px; background: var(--pc-separator); }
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

  .emp { margin-top: 16px; padding: 22px 16px; text-align: center; font-size: 14px; color: var(--pc-text-2); }
  .old { display: flex; align-items: center; justify-content: center; gap: 8px; width: calc(100% - 32px); margin: 18px 16px 0; border: 0; border-radius: 14px; background: var(--pc-surface-1); color: var(--pc-primary); font: 500 15px var(--pc-font); padding: 13px; cursor: pointer; }
  .old:disabled { color: var(--pc-text-2); }
  .old:active:not(:disabled) { background: var(--pc-surface-2); }
  .spin { width: 13px; height: 13px; border-radius: 50%; border: 2px solid var(--pc-surface-3); border-top-color: var(--pc-text-2); animation: sp .8s linear infinite; }
  @keyframes sp { to { transform: rotate(360deg); } }
</style>
