<script>
  import { onMount, untrack } from "svelte";
  import Ticker from "./components/Ticker.svelte";
  import Avatar from "./components/Avatar.svelte";
  import PoolDrawer from "./components/PoolDrawer.svelte";
  import Beranda from "./components/Beranda.svelte";
  import Riwayat from "./components/Riwayat.svelte";
  import Partner from "./components/Partner.svelte";
  import Input from "./components/Input.svelte";
  import Grafik from "./components/Grafik.svelte";
  import Pool from "./components/Pool.svelte";
  import Sheet from "./components/Sheet.svelte";
  import { st, acc, wallets, haveAll, vrows, partnerCalc, loadData, rebuild, getBal, getDlmm, getPrice, getKurs, refreshData, resetClosed } from "./lib/store.svelte.js";
  import { slug } from "./lib/logic.js";
  import { SPIN, NAV_ICON } from "./lib/icons.js";
  import { buzz } from "./lib/ui.js";
  import { fold, revealSkeletons } from "./lib/motion.js";
  import Swap from "./components/Swap.svelte";

  const TABS = ["beranda", "riwayat", "partner", "pool", "input"];
  // Partner hanya untuk akun partner; Pool (cari dan analitik pool lain) hanya untuk akun pribadi.
  const tabOk = (p) => TABS.includes(p) && (p !== "partner" || acc().partner) && (p !== "pool" || !acc().partner);
  // Halaman grafik (bukan tab): #grafik-sol atau #grafik-<alamat pool>.
  const grafikOk = (a) => a === "sol" || /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a);
  const parseHash = (h) => {
    const s = (h || "#beranda").slice(1);
    const i = s.indexOf("-");
    return i < 0 ? [s, ""] : [s.slice(0, i), s.slice(i + 1)];
  };

  let hash = $state(location.hash);
  const route = $derived.by(() => {
    const [p, a] = parseHash(hash);
    if (p === "grafik") return grafikOk(a) ? [p, a] : ["beranda", ""];
    return tabOk(p) ? [p, a] : ["beranda", ""];
  });
  const pg = $derived(route[0]);
  const arg = $derived(route[1]);

  // Sheet: detail riwayat, transaksi, atau partner, hanya saat tab asalnya aktif dan datanya ada.
  const sheetKind = $derived.by(() => {
    if (pg === "beranda" && arg === "posisi") return "posisi";
    if (pg === "riwayat" && arg && vrows().some((r) => r.d === arg)) return "riwayat";
    if (pg === "input" && /^\d+$/.test(arg) && st.T?.rows[Number(arg)]?.tipe !== undefined && st.T.rows[Number(arg)].tipe !== "Awal") return "tx";
    if (pg === "partner" && arg) {
      if (arg === "pengelola") return partnerCalc() ? "partner" : null;
      const pc = partnerCalc();
      return pc && pc.P.some((x) => slug(x.nama) === arg) ? "partner" : null;
    }
    return null;
  });

  const grafikTitle = $derived.by(() => {
    if (pg !== "grafik") return "";
    if (arg === "sol") return "SOL";
    const q = wallets().flatMap((w) => st.S.dl[w.a]?.pools || []).find((p) => p.addr === arg);
    const m = q || st.pm[arg];
    return m ? m.x + "/" + m.y : "Grafik";
  });
  const cnavTitle = $derived({ beranda: acc().name, riwayat: "Riwayat", partner: "Partner", input: "Input", pool: "Pool", grafik: grafikTitle }[pg]);
  const have = $derived(haveAll());
  const bad = $derived(!st.S.ok.price && !st.S.ok.rpc && !st.S.ok.dl);
  const warnOn = $derived(st.bootErr || (st.last && bad && st.tried));
  const warnText = $derived(st.bootErr
    ? "Data riwayat gagal dimuat. Buka lewat alamat website, bukan file lokal."
    : "Data live tidak bisa diambil di sini. Buka lewat Chrome atau Safari biasa (bukan pratinjau) lalu coba lagi.");
  // Spinner lama dihapus (mendorong konten saat hilang); loading sekarang berupa skeleton di tiap halaman.
  const noHist = $derived(st.loaded && !st.last);
  const skStop = $derived(st.bootErr || noHist);

  // Nav kapsul: tab halaman di kapsul, Input jadi tombol bulat terpisah.
  const NAV_LABEL = { beranda: "Beranda", riwayat: "Riwayat", partner: "Partner", pool: "Pool" };
  const navTabs = $derived(acc().partner ? ["beranda", "riwayat", "partner"] : ["beranda", "riwayat", "pool"]);
  const navIdx = $derived(navTabs.indexOf(pg));

  let scrolled = $state(false);
  // Nav turun saat scroll ke bawah, muncul lagi saat scroll ke atas atau di puncak halaman.
  let navHid = $state(false);
  let ptrEl = $state(null);
  const PTR = { pull: "Tarik untuk memperbarui", go: "Lepas untuk memperbarui", busy: "Memperbarui...", ok: "Selesai", err: "Gagal" };
  let ptr = $state("pull");

  // Halaman baru masuk dari sisi tempat tabnya berada; grafik lebih dalam, jadi datang dari lebih jauh.
  const ORDER = { beranda: 0, riwayat: 1, partner: 2, pool: 2, input: 3, grafik: 4 };
  let dx = $state(0);

  // Ganti halaman: gulung ke atas dan judul tab.
  // Kembali dari grafik ke tab asalnya (Beranda atau Pool): posisi gulung tab itu dipulihkan.
  let prevPg = "", fromY = 0;
  let grafikFrom = $state("beranda");
  $effect(() => {
    const p = pg;
    untrack(() => {
      if (p === "grafik" && prevPg !== "grafik") { grafikFrom = prevPg === "pool" ? "pool" : "beranda"; fromY = scrollY; }
      const y = prevPg === "grafik" && p === grafikFrom ? fromY : 0;
      prevPg = p;
      requestAnimationFrame(() => scrollTo(0, y));
    });
  });
  $effect(() => { document.title = acc().name; });

  function sheetOpen() { return !!document.getElementById("sheet")?.classList.contains("on"); }

  async function switchAcc(id) {
    if (id === st.accId) return;
    st.accId = id;
    try { localStorage.setItem("lh_acc", id); } catch (_) {}
    st.S.bal = {}; st.S.ws = {}; st.S.usdc = {}; st.S.dl = {}; st.S.life = {};
    st.S.t.rpc = 0; st.S.t.dl = 0; resetClosed();
    st.hist = []; st.intra = []; st.T = null; rebuild();
    st.loaded = false; st.tried = false; st.bootErr = false;
    if (!tabOk(parseHash(location.hash)[0])) location.hash = "#beranda";
    const d = await loadData();
    if (d && acc().id === id) { st.hist = d.h; st.T = d.t; st.intra = d.i; rebuild(); st.loaded = true; }
    await Promise.all([getBal(), getDlmm()]);
    st.tried = true;
  }

  async function boot() {
    const d = await loadData();
    if (d) { st.hist = d.h; st.T = d.t; st.intra = d.i; rebuild(); st.loaded = true; }
    else st.bootErr = true;
  }
  async function loopPrice() { await Promise.all([getPrice(), getKurs()]); st.tried = true; setTimeout(loopPrice, 15000); }
  async function loopBal() { await Promise.all([getBal(), getDlmm()]); setTimeout(loopBal, 20000); }
  const refreshAll = () => { getPrice(); Promise.all([getBal(), getDlmm()]); refreshData(); };

  onMount(() => {
    const onHash = () => {
      const old = pg;
      hash = location.hash;
      if (pg !== old) dx = Math.sign(ORDER[pg] - ORDER[old]) * (pg === "grafik" || old === "grafik" ? 72 : 28);
    };
    const stopReveal = revealSkeletons(document.body);
    // Nav baru ganti arah setelah 24px gulir searah, sekali per frame, dan pantulan di ujung atas/bawah halaman diabaikan,
    // supaya nav tidak bolak-balik muncul-turun saat jari sedikit berbalik arah.
    let lastY = scrollY, run = 0, raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const max = document.documentElement.scrollHeight - innerHeight;
        const y = Math.min(Math.max(scrollY, 0), Math.max(max, 0));
        scrolled = y > 46;
        if (y < 10) { navHid = false; lastY = y; run = 0; return; }
        const d = y - lastY;
        lastY = y;
        if (!d) return;
        run = (d > 0) === (run > 0) ? run + d : d;
        if (run > 24) navHid = true;
        else if (run < -24) navHid = false;
      });
    };
    addEventListener("hashchange", onHash);
    addEventListener("scroll", onScroll, { passive: true });
    const onVis = () => { if (!document.hidden) refreshAll(); };
    const onPageShow = (e) => { if (e.persisted) refreshAll(); };
    document.addEventListener("visibilitychange", onVis);
    addEventListener("pageshow", onPageShow);
    addEventListener("online", refreshAll);
    const iv = setInterval(() => { if (!document.hidden) refreshData(); }, 300000);

    // Tarik ke bawah di Beranda untuk memperbarui data.
    let y0 = 0, pull = 0, on = false, busy = false;
    const p = ptrEl;
    const reset = () => { on = false; pull = 0; p.classList.remove("pull"); if (!busy) p.style.height = "0"; };
    const onTs = (e) => { on = !busy && !sheetOpen() && scrollY <= 0 && parseHash(location.hash)[0] === "beranda" && !e.target.closest("svg,input,textarea,select,.dr,.scrim"); y0 = e.touches[0].clientY; pull = 0; };
    const onTm = (e) => {
      if (!on) return;
      const d = e.touches[0].clientY - y0;
      if (d <= 0 || scrollY > 0) { reset(); return; }
      pull = Math.min(80, d * 0.5);
      p.classList.add("pull"); p.style.height = pull + "px";
      ptr = pull >= 60 ? "go" : "pull";
    };
    const onTe = async () => {
      if (!on || pull < 60) { reset(); return; }
      on = false; p.classList.remove("pull");
      busy = true; buzz(); p.style.height = "44px";
      ptr = "busy";
      try {
        await Promise.all([getPrice(), getBal(), getDlmm(), refreshData()]);
        st.tried = true;
        ptr = "ok";
      } catch (_) { ptr = "err"; }
      setTimeout(() => { p.style.height = "0"; busy = false; pull = 0; }, 700);
    };
    addEventListener("touchstart", onTs, { passive: true });
    addEventListener("touchmove", onTm, { passive: true });
    addEventListener("touchcancel", reset, { passive: true });
    addEventListener("touchend", onTe);

    boot().then(() => { loopPrice(); loopBal(); });

    if ("serviceWorker" in navigator && location.protocol === "https:") {
      addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
    }
    return () => {
      stopReveal();
      removeEventListener("hashchange", onHash);
      removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVis);
      removeEventListener("pageshow", onPageShow);
      removeEventListener("online", refreshAll);
      removeEventListener("touchstart", onTs);
      removeEventListener("touchmove", onTm);
      removeEventListener("touchcancel", reset);
      removeEventListener("touchend", onTe);
      clearInterval(iv);
    };
  });
</script>

<div id="app" class:sk-stop={skStop} style:--dx="{dx}px">
  <Ticker />
  <div class="cnav" class:on={scrolled}><div>{cnavTitle}</div></div>
  {#if pg === "beranda" && !acc().partner}<PoolDrawer icon {scrolled} />{/if}
  <Avatar onSwitch={switchAcc} {scrolled} />

  {#if warnOn}<div class="warnb" transition:fold>{warnText}</div>{/if}
  {#if noHist}<div class="bootld" transition:fold><span>Belum ada riwayat. Pencatatan otomatis pertama akan membuatnya.</span></div>{/if}
  <div id="ptr" bind:this={ptrEl}><span class="pt">
    {#if ptr === "busy"}{@html SPIN}
    {:else if ptr === "ok"}<svg class="cek" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" pathLength="1" fill="none" stroke="var(--pc-success)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
    {:else if ptr !== "err"}<svg class="pta" class:go={ptr === "go"} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14m-6-6 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>{/if}
    <Swap text={PTR[ptr]} />
  </span></div>

  <section class="page" class:on={pg === "beranda"} id="p-beranda">
    <div class="lt"><div>{#key acc().id}<h1>{acc().name}</h1>{/key}</div></div>
    <Beranda />
  </section>

  <section class="page" class:on={pg === "riwayat"} id="p-riwayat">
    <Riwayat />
  </section>

  <section class="page" class:on={pg === "partner"} id="p-partner">
    <div class="lt"><div><h1>Partner</h1></div></div>
    <Partner />
  </section>

  <section class="page" class:on={pg === "pool"} id="p-pool">
    {#if !acc().partner}<div class="lt"><div><h1>Pool</h1></div></div><Pool />{/if}
  </section>

  <section class="page" class:on={pg === "input"} id="p-input">
    <Input />
  </section>

  <section class="page" class:on={pg === "grafik"} id="p-grafik">
    {#if pg === "grafik"}{#key arg}<Grafik {arg} from={grafikFrom} />{/key}{/if}
  </section>

  <nav id="nav" class:hid={navHid} aria-label="Navigasi utama">
    <div class="navp" style="--n:{navTabs.length}">
      <i class="navb" class:off={navIdx < 0} style="--i:{Math.max(0, navIdx)}"></i>
      {#each navTabs as t (t)}
        <a href="#{t}" class:on={pg === t} aria-label={NAV_LABEL[t]} aria-current={pg === t ? "page" : undefined}>{@html NAV_ICON[t]}</a>
      {/each}
    </div>
    <a href="#input" class="navf" class:on={pg === "input"} aria-label="Input" aria-current={pg === "input" ? "page" : undefined}>{@html NAV_ICON.input}</a>
  </nav>
</div>

<Sheet kind={sheetKind} arg={arg} base={pg} />
