<script>
  // Isi drawer riwayat posisi: posisi DLMM yang sudah ditutup (semua wallet akun, termasuk PDA HawkFi).
  // Filter: Harian (grup hari, isi posisi), Mingguan (grup minggu, isi hari), Bulanan (grup bulan, isi minggu).
  // Ketuk baris di Mingguan/Bulanan = turun satu tingkat ke grup itu. Judul grup menempel saat digulir.
  import { tick } from "svelte";
  import { st, mask, csgn, setClosedRange, setClosedCustom, closedSpan, shortRange, closedRangeName, CL_RANGES, closedDays, closedSum, closedPending, wibAt } from "../lib/store.svelte.js";
  import { fmt, cls, tgl, wibToday } from "../lib/logic.js";
  import { marquee } from "../lib/marquee.js";
  import { pop } from "../lib/motion.js";
  import Roll from "./Roll.svelte";
  import Swap from "./Swap.svelte";

  let bad = $state({}); // ikon token yang gagal dimuat
  let menu = $state(null); // menu filter yang terbuka: "p" (periode) | "c" (tanggal custom) | "g" (kelompok)
  // Draft tanggal custom (baru dipakai saat Terapkan).
  let ca = $state(""), cb = $state("");
  const lo = () => new Date(Date.parse(wibToday()) - 364 * 864e5).toISOString().slice(0, 10); // paling jauh 1 tahun
  const clamp = (d) => (d < lo() ? lo() : d > wibToday() ? wibToday() : d);
  const ord = $derived(ca <= cb ? [ca, cb] : [cb, ca]);
  const nDays = $derived(ca && cb ? Math.round((Date.parse(ord[1]) - Date.parse(ord[0])) / 864e5) + 1 : 0);
  function openCustom() { const sp = closedSpan(); ca = sp.a < lo() ? lo() : sp.a; cb = sp.b; menu = "c"; }
  const quick = (a, b) => { ca = clamp(a); cb = clamp(b); };
  const monthEnd = (m) => { const [y, mo] = m.split("-").map(Number); return new Date(Date.UTC(y, mo, 0)).toISOString().slice(0, 10); };
  const longDate = (d) => tgl(d, { day: "numeric", month: "short", year: "numeric" });
  const MODES = [["h", "Per hari"], ["w", "Per minggu"], ["m", "Per bulan"]];
  const pick = (fn) => { fn(); menu = null; };
  let mode = $state(["h", "w", "m"].includes(localStorage.getItem("lh_clmode")) ? localStorage.getItem("lh_clmode") : "h");

  // ---------- tanggal (string YYYY-MM-DD, WIB) ----------
  const D = (s) => Date.parse(s);
  const add = (s, n) => new Date(D(s) + n * 864e5).toISOString().slice(0, 10);
  const weekOf = (s) => add(s, -((new Date(D(s)).getUTCDay() + 6) % 7)); // Senin
  const monthOf = (s) => s.slice(0, 8) + "01";
  const span = (s) => Math.round((D(wibToday()) - D(s)) / 864e5) + 1; // jumlah hari dari s sampai hari ini
  const monthsAgo = (k) => { const [y, m] = wibToday().split("-").map(Number); return new Date(Date.UTC(y, m - 1 - k, 1)).toISOString().slice(0, 10); };

  $effect(() => { try { localStorage.setItem("lh_clmode", mode); } catch (_) {} });

  // ---------- label ----------
  const sd = (s) => tgl(s, { day: "numeric", month: "short" });
  const range = (a, b) => (a === b ? sd(a) : a.slice(0, 7) === b.slice(0, 7) ? +a.slice(8) + "–" + sd(b) : sd(a) + " – " + sd(b));
  const dayName = (d) => { const n = span(d) - 1; return n === 0 ? "Hari ini" : n === 1 ? "Kemarin" : tgl(d, { weekday: "short", day: "numeric", month: "short" }); };
  const weekName = (w) => { const n = Math.round((D(weekOf(wibToday())) - D(w)) / (7 * 864e5)); return n === 0 ? "Minggu ini" : n === 1 ? "Minggu lalu" : range(w < since() ? since() : w, add(w, 6)); };
  const since = () => closedSpan().a; // hari pertama periode
  // Minggu w di dalam bulan m (Bulanan): rentangnya dipotong di batas bulan dan periode, supaya tidak tumpang tindih.
  const weekIn = (w, m) => { const a = [w, m, since()].sort().at(-1), e = add(w, 6), me = add(add(m, 32).slice(0, 8) + "01", -1), b = [e, me, closedSpan().b].sort()[0]; return weekOf(wibToday()) === w ? "Minggu ini" : range(a, b); };
  const monthName = (m) => { const n = [0, 1].find((k) => monthsAgo(k) === m); return n === 0 ? "Bulan ini" : n === 1 ? "Bulan lalu" : tgl(m, { month: "long", year: "numeric" }); };

  const dur = (s) => { const m = Math.max(1, Math.round(s / 60)), h = Math.floor(m / 60), d = Math.floor(h / 24); return d ? d + "h " + (h % 24) + "j" : h ? h + "j " + (m % 60) + "m" : m + "m"; };
  const sol = (n, d = 4) => (n >= 0 ? "+" : "−") + fmt(Math.abs(n), d);

  // ---------- pengelompokan ----------
  const bucket = (items, keyOf) => {
    const out = [];
    for (const x of items) {
      const k = keyOf(x.d);
      let g = out[out.length - 1];
      if (!g || g.k !== k) out.push((g = { k, items: [], sol: 0, usd: 0, n: 0 }));
      g.items.push(x); g.sol += x.sol; g.usd += x.usd; g.n += x.n;
    }
    return out;
  };
  const days = $derived(closedDays().map((g) => ({ ...g, n: g.rows.length })));
  const weeks = $derived(bucket(days, weekOf).map((g) => ({ ...g, d: g.k })));
  const groups = $derived(
    mode === "h" ? days.map((g) => ({ k: g.d, t: dayName(g.d), s: (span(g.d) <= 2 ? sd(g.d) + " · " : "") + g.n + " posisi", sol: g.sol, usd: g.usd, rows: g.rows }))
    : mode === "w" ? weeks.map((g) => ({ k: g.k, t: weekName(g.k), s: (weekName(g.k).startsWith("Minggu") ? range(g.k, add(g.k, 6)) + " · " : "") + g.n + " posisi", sol: g.sol, usd: g.usd, sub: g.items.map((x) => ({ k: x.d, t: dayName(x.d), s: x.n + " posisi", sol: x.sol, usd: x.usd })) }))
    : bucket(days, monthOf).map((g) => ({ k: g.k, t: monthName(g.k), s: (monthName(g.k).startsWith("Bulan") ? tgl(g.k, { month: "long", year: "numeric" }) + " · " : "") + g.n + " posisi", sol: g.sol, usd: g.usd, sub: bucket(g.items, weekOf).map((x) => ({ k: x.k, t: weekIn(x.k, g.k), s: x.n + " posisi", sol: x.sol, usd: x.usd })) }))
  );
  const sum = $derived(closedSum());
  // Periode panjang bisa ratusan baris: grupnya dibuat satu per frame supaya layar tidak macet.
  let cap = $state(3);
  $effect(() => {
    const n = groups.length;
    if (cap > Math.max(3, n)) cap = Math.max(3, n);
    if (cap >= n) return;
    const id = requestAnimationFrame(() => (cap += 1));
    return () => cancelAnimationFrame(id);
  });

  // Ketuk baris ringkasan: pindah ke tingkat di bawahnya lalu gulir ke grup itu.
  async function drill(k) {
    mode = mode === "m" ? "w" : "h";
    cap = groups.length;
    await tick();
    document.getElementById("cg-" + k)?.scrollIntoView({ block: "start", behavior: "smooth" });
  }
</script>

{#snippet ico(x, k)}
  {@const src = x["i" + k] || st.ic[x["m" + k]]}
  {@const sym = x[k] || "?"}
  <i class={k}>{#if src && !bad[src]}<img {src} alt="" loading="lazy" onerror={() => (bad = { ...bad, [src]: true })} />{:else}{sym.slice(0, 1)}{/if}</i>
{/snippet}

<div class="flt">
  <div class="cw">
    <button type="button" class="chip" class:on={menu === "p"} aria-haspopup="menu" aria-expanded={menu === "p"} onclick={() => (menu = menu === "p" ? null : "p")}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg><Swap text={closedRangeName()} /><svg class="dw" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>
    </button>
    {#if menu === "p"}
      <div class="pop" data-mo role="menu" aria-label="Periode" in:pop out:pop={{ duration: 140 }}>
        {#each CL_RANGES as [, n, l] (n)}
          {@const on = !st.cl.custom && st.cl.days === n}
          <button type="button" role="menuitemradio" aria-checked={on} onclick={() => pick(() => setClosedRange(n))}>{l} terakhir{#if on}<svg class="mo-cek" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="m5 12.5 4.5 4.5L19 7.5"/></svg>{/if}</button>
        {/each}
        <button type="button" class="cu" role="menuitemradio" aria-checked={!!st.cl.custom} onclick={openCustom}>
          <span>Pilih tanggal{#if st.cl.custom}<small>{shortRange(st.cl.custom.a, st.cl.custom.b)}</small>{/if}</span>
          {#if st.cl.custom}<svg class="mo-cek" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="m5 12.5 4.5 4.5L19 7.5"/></svg>{:else}<svg class="nx" viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6"/></svg>{/if}
        </button>
      </div>
    {/if}
    {#if menu === "c"}
      <div class="pop cp" data-mo role="dialog" aria-label="Pilih tanggal" in:pop out:pop={{ duration: 140 }}>
        <div class="ch">
          <button type="button" class="bk" aria-label="Kembali" onclick={() => (menu = "p")}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6-6 6 6 6"/></svg></button>
          <b>Pilih tanggal</b>
        </div>
        <div class="dd">
          {#each [["Dari", ca, (v) => (ca = clamp(v))], ["Sampai", cb, (v) => (cb = clamp(v))]] as [l, v, set], i}
            {#if i}<svg class="ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-5-5 5 5-5 5"/></svg>{/if}
            <label class="dt" onclick={(ev) => { const el = ev.currentTarget.querySelector("input"); if (ev.target !== el) ev.preventDefault(); try { el.showPicker(); } catch (_) { el.focus(); } }}>
              <small>{l}</small>
              <b class="num"><Swap text={v ? longDate(v) : "--"} /></b>
              <input type="date" min={lo()} max={wibToday()} value={v} onchange={(e) => e.currentTarget.value && set(e.currentTarget.value)} />
            </label>
          {/each}
        </div>
        <div class="qk">
          <button type="button" onclick={() => quick(wibToday().slice(0, 8) + "01", wibToday())}>Bulan ini</button>
          <button type="button" onclick={() => { const m = add(wibToday().slice(0, 8) + "01", -1).slice(0, 8) + "01"; quick(m, monthEnd(m)); }}>Bulan lalu</button>
          <button type="button" onclick={() => quick(add(wibToday(), -44), wibToday())}>45 hari</button>
        </div>
        <div class="cf">
          <span class="num"><Roll pop value={nDays + " hari"} /></span>
          <button type="button" class="ap" disabled={!nDays} onclick={() => pick(() => setClosedCustom(ord[0], ord[1]))}>Terapkan</button>
        </div>
      </div>
    {/if}
  </div>
  <div class="cw">
    <button type="button" class="chip" class:on={menu === "g"} aria-haspopup="menu" aria-expanded={menu === "g"} onclick={() => (menu = menu === "g" ? null : "g")}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4"/></svg><Swap text={MODES.find((m) => m[0] === mode)[1]} /><svg class="dw" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>
    </button>
    {#if menu === "g"}
      <div class="pop" data-mo role="menu" aria-label="Kelompokkan" in:pop out:pop={{ duration: 140 }}>
        {#each MODES as [v, l] (v)}
          <button type="button" role="menuitemradio" aria-checked={mode === v} onclick={() => pick(() => (mode = v))}>{l}{#if mode === v}<svg class="mo-cek" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="m5 12.5 4.5 4.5L19 7.5"/></svg>{/if}</button>
        {/each}
      </div>
    {/if}
  </div>
</div>
{#if menu}<div class="veil" role="presentation" onclick={() => (menu = null)}></div>{/if}

{#if closedPending()}
  <!-- Bayangan: markup dan kelas sama dengan versi jadi di bawah, teksnya placeholder, supaya ukurannya identik. -->
  <div class="top" aria-busy="true">
    <small>{closedRangeName()}{closedSpan().custom ? "" : " terakhir"}</small>
    <div class="tb">
      <b class="num"><span class="sk">+0.000<span class="u">&nbsp;SOL</span></span></b>
      <span class="num sk">+$00.00</span>
    </div>
    <div class="chips num">
      <span class="sk">00 posisi</span>
      <span class="sk"><i></i>00 profit</span>
      <span class="sk"><i></i>00 rugi</span>
    </div>
  </div>
  {#each [0, 1] as i (i)}
    <section aria-hidden="true">
      <div class="dh">
        <div><b><span class="sk">Kemarin</span></b><small><span class="sk">17 Des · 3 posisi</span></small></div>
        <div class="num dr"><b><span class="sk">+0.000</span></b><small><span class="sk">+$00.00</span></small></div>
      </div>
      <div class="card">
        {#each [0, 1, 2] as j (j)}
          {#if mode === "h"}
            <div class="pr">
              <span class="tk sk-box"></span>
              <span class="pm"><b><span class="sk">TOKEN/SOL</span></b><small class="num"><span class="sk">00:00 · 0j 00m</span></small></span>
              <span class="pv num"><b><span class="sk">+0.0000</span></b><small><span class="sk">+0.00%</span></small></span>
            </div>
          {:else}
            <div class="pr sr">
              <i class="bar sk-box"></i>
              <span class="pm"><b><span class="sk">Minggu ini</span></b><small class="num"><span class="sk">3 posisi</span></small></span>
              <span class="pv num"><b><span class="sk">+0.000</span></b><small><span class="sk">+$00.00</span></small></span>
              <span class="chev" aria-hidden="true">›</span>
            </div>
          {/if}
        {/each}
      </div>
    </section>
  {/each}
{:else}
  <div class="top">
    <small>{closedRangeName()}{closedSpan().custom ? "" : " terakhir"}{#if st.cl.busy}<span class="spin" aria-label="Memuat"></span>{/if}</small>
    <div class="tb">
      <b class="num {sum.n ? cls(sum.sol) : ''}"><Roll pop value={sum.n ? mask(sol(sum.sol, 3)) : "0"} /><span class="u">&nbsp;SOL</span></b>
      {#if sum.n}<span class="num {cls(sum.usd)}"><Roll pop value={mask(csgn(sum.usd))} /></span>{/if}
    </div>
    {#if sum.n}
      <div class="chips num">
        <span>{sum.n} posisi</span>
        <span><i class="up"></i>{sum.win} profit</span>
        <span><i class="dn"></i>{sum.n - sum.win} rugi</span>
      </div>
    {/if}
  </div>

  {#each groups.slice(0, cap) as g, gi (mode + g.k)}
    <section id={"cg-" + g.k}>
      <div class="dh">
        <div><b>{g.t}</b><small>{g.s}</small></div>
        <div class="num dr"><b class={cls(g.sol)}>{mask(sol(g.sol, 3))}</b><small>{mask(csgn(g.usd))}</small></div>
      </div>
      <!-- Dua grup teratas langsung terlihat saat drawer dibuka, sisanya masuk mengikuti gulir. -->
      <div class="card" data-mo={gi < 2 ? "rows" : "scroll"}>
        {#if g.rows}
          {#each g.rows as x (x.id)}
            <a class="pr" href={(x.pro ? "https://www.meteora.ag/dlmm-pro/" : "https://app.meteora.ag/dlmm/") + x.pool} target="_blank" rel="noopener" aria-label="{x.x}/{x.y}{x.pro ? ', DLMM Pro' : ''}, {sol(x.sol)} SOL">
              <span class="tk" aria-hidden="true">{@render ico(x, "x")}{@render ico(x, "y")}</span>
              <span class="pm">
                <b use:marquee>{x.x}/{x.y}{#if x.pro}<span class="pro">DLMM Pro</span>{/if}</b>
                <small class="num" use:marquee>{wibAt(x.close).slice(11, 16)} · {dur(x.close - x.open)}</small>
              </span>
              <span class="pv num">
                <b class={cls(x.sol)}>{mask(sol(x.sol))}</b>
                <small class={cls(x.sol)}>{mask((x.pct >= 0 ? "+" : "−") + fmt(Math.abs(x.pct), 2) + "%")}</small>
              </span>
            </a>
          {/each}
        {:else}
          {#each g.sub as r (r.k)}
            <button type="button" class="pr sr" onclick={() => drill(r.k)}>
              <i class="bar {cls(r.sol)}" aria-hidden="true"></i>
              <span class="pm"><b use:marquee>{r.t}</b><small class="num" use:marquee>{r.s}</small></span>
              <span class="pv num"><b class={cls(r.sol)}>{mask(sol(r.sol, 3))}</b><small>{mask(csgn(r.usd))}</small></span>
              <span class="chev" aria-hidden="true">›</span>
            </button>
          {/each}
        {/if}
      </div>
    </section>
  {:else}
    <div class="card emp">Belum ada posisi ditutup</div>
  {/each}

{/if}

<style>
  .flt { position: relative; z-index: 20; display: flex; gap: 8px; margin: 10px 16px 0; }
  .cw { position: relative; }
  .chip { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 10px 0 12px; border: 0; border-radius: 99px; background: var(--pc-surface-1); color: var(--pc-text); font: 500 14px var(--pc-font); cursor: pointer; -webkit-tap-highlight-color: transparent; transition: background .15s, scale .18s var(--mo-out); }
  .chip:active, .chip.on { background: var(--pc-surface-2); }
  .chip svg { width: 16px; height: 16px; fill: none; stroke: var(--pc-text-2); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .chip svg.dw { width: 14px; height: 14px; margin-left: -1px; transition: transform .2s; }
  .chip.on svg.dw { transform: rotate(180deg); }
  .pop { position: absolute; top: calc(100% + 6px); left: 0; min-width: 200px; padding: 4px 0; background: var(--pc-surface-2); border-radius: 14px; box-shadow: var(--pc-shadow-menu); transform-origin: top left; --mo-step: 24ms; --iy: -6px; }
  .pop button { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; padding: 11px 16px; border: 0; background: none; color: var(--pc-text); font: 400 15px var(--pc-font); text-align: left; cursor: pointer; }
  .pop button + button { box-shadow: inset 0 .5px 0 var(--pc-separator); }
  .pop button:active { background: var(--pc-surface-3); }
  .pop button[aria-checked="true"] { font-weight: 600; }
  .pop svg { width: 18px; height: 18px; fill: none; stroke: var(--pc-primary); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
  .veil { position: fixed; inset: 0; z-index: 15; }
  .pop .cu { flex-wrap: nowrap; }
  .pop .cu span { display: flex; flex-direction: column; }
  .pop .cu small { font-size: 12px; font-weight: 400; color: var(--pc-text-2); margin-top: 1px; }
  .pop svg.nx { stroke: var(--pc-text-3); width: 16px; height: 16px; }

  .cp { width: min(352px, calc(100vw - 32px)); padding: 4px 14px 14px; }
  .ch { display: flex; align-items: center; gap: 4px; height: 44px; margin: 0 -6px; }
  .ch b { font-size: 15px; font-weight: 600; }
  .pop .ch .bk { width: 36px; height: 36px; padding: 0; justify-content: center; border-radius: 50%; box-shadow: none; }
  .pop .ch .bk svg { stroke: var(--pc-text); width: 20px; height: 20px; }
  .dd { display: flex; align-items: center; gap: 6px; }
  .ar { flex: none; width: 16px; height: 16px; fill: none; stroke: var(--pc-text-3) !important; stroke-width: 2; }
  .dt { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; padding: 10px 12px; border-radius: 12px; background: var(--pc-surface-3); cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .dt:active { background: #48484a; }
  .dt small { font-size: 11px; color: var(--pc-text-2); }
  .dt b { font-size: 15px; font-weight: 600; margin-top: 2px; white-space: nowrap; color: var(--pc-text); }
  .dt input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; border: 0; padding: 0; margin: 0; cursor: pointer; color-scheme: dark; }
  .qk { display: flex; gap: 6px; margin-top: 10px; }
  .pop .qk button { width: auto; flex: 1; justify-content: center; padding: 8px 6px; border-radius: 99px; background: var(--pc-surface-1); font-size: 13px; font-weight: 500; color: var(--pc-text); box-shadow: none; }
  .cf { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 14px; }
  .cf span { font-size: 13px; color: var(--pc-text-2); }
  .pop .cf .ap { width: auto; padding: 10px 22px; border-radius: 99px; background: var(--pc-primary-fill); color: #fff; font-size: 15px; font-weight: 600; justify-content: center; box-shadow: none; }
  .pop .cf .ap:disabled { opacity: .4; }
  .top { margin: 12px 16px 0; padding: 16px; background: var(--pc-surface-1); border-radius: 16px; }
  .top small { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--pc-text-2); }
  .tb { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-top: 2px; }
  .tb b { font-size: 28px; font-weight: 650; letter-spacing: -.4px; }
  .tb b .u { font-size: 15px; font-weight: 500; color: var(--pc-text-2); }
  .tb > span { font-size: 15px; font-weight: 500; }
  .chips { display: flex; gap: 6px; margin-top: 12px; flex-wrap: wrap; }
  .chips span { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; padding: 5px 10px; border-radius: 99px; background: var(--pc-surface-2); color: var(--pc-text-2); }
  .chips i { width: 6px; height: 6px; border-radius: 50%; }
  .chips i.up { background: var(--pc-success); }
  .chips i.dn { background: var(--pc-destructive); }

  /* Judul grup menempel di atas area gulir drawer. */
  section { scroll-margin-top: 0; }
  .dh { position: sticky; top: 0; z-index: 2; display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 18px 32px 8px; background: var(--pc-bg); }
  .dh > div { display: flex; flex-direction: column; min-width: 0; }
  .dh b { font-size: 15px; font-weight: 600; color: var(--pc-text); }
  .dh small { font-size: 12px; color: var(--pc-text-3); margin-top: 1px; }
  .dr { align-items: flex-end; }
  .dr b.up { color: var(--pc-success); }
  .dr b.dn { color: var(--pc-destructive); }

  .card { margin: 0 16px; background: var(--pc-surface-1); border-radius: 16px; overflow: hidden; overflow: clip; }
  .pr { position: relative; display: flex; align-items: center; gap: 12px; padding: 11px 16px; color: inherit; text-decoration: none; -webkit-tap-highlight-color: transparent; }
  .pr + .pr::before { content: ""; position: absolute; left: 62px; right: 0; top: 0; height: .5px; background: var(--pc-separator); }
  .pr:active { background: var(--pc-surface-2); }
  .sr { width: 100%; border: 0; background: none; font: inherit; text-align: left; cursor: pointer; }
  .sr + .sr::before { left: 32px; }
  .bar { flex: none; width: 4px; height: 30px; border-radius: 99px; }
  .bar:not(.sk-box) { animation: mo-gy .5s var(--mo-spring) .25s backwards; }
  .bar.up { background: var(--pc-success); }
  .bar.dn { background: var(--pc-destructive); }
  .sr .chev { margin-left: 2px; }
  .tk { position: relative; width: 34px; height: 22px; flex: none; }
  .tk i { overflow: hidden; position: absolute; top: 0; width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font: 700 10.5px/1 var(--pc-font); font-style: normal; color: #fff; box-shadow: 0 0 0 2px var(--pc-surface-1); }
  .tk .x { left: 0; z-index: 1; background: #6A4FE8; }
  .tk .y { left: 12px; background: linear-gradient(135deg, #9945FF, #14F195); }
  .tk :global(img) { width: 100%; height: 100%; object-fit: cover; display: block; }
  .pm { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .pm b { font-size: 15px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pro { display: inline-block; margin-left: 6px; font-size: 10px; font-weight: 650; letter-spacing: .02em; padding: 1px 6px; border-radius: 99px; vertical-align: 1px; }
  .pm small, .pv small { font-size: 12px; color: var(--pc-text-2); margin-top: 2px; }
  .pv { display: flex; flex-direction: column; align-items: flex-end; white-space: nowrap; }
  .pv b { font-size: 15px; font-weight: 600; }
  .pv small.up { color: var(--pc-success); }
  .pv small.dn { color: var(--pc-destructive); }

  .tk.sk-box { border-radius: 11px; }
  .bar.sk-box { border-radius: 99px; }
  .emp { margin-top: 16px; padding: 22px 16px; text-align: center; font-size: 14px; color: var(--pc-text-2); }
  .spin { display: inline-block; width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--pc-surface-3); border-top-color: var(--pc-text-2); animation: sp .8s linear infinite; }
  @keyframes sp { to { transform: rotate(360deg); } }
</style>
