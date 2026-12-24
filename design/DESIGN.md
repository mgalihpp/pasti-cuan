# Pasti Cuan — Dark iOS-style redesign

Deliverables in this folder:

| File | What it is |
|---|---|
| `DESIGN.md` | This document: tokens, type, components, states, motion, gesture map, accessibility checklist, handoff, open questions |
| `tokens.css` | Design tokens as CSS custom properties (the handoff source of truth) |
| `prototype.html` | Clickable prototype with the core screens and most gestures in section 6. Built vs. spec-only is listed in *Implementation status*. Serve over HTTP (`python -m http.server`); `file://` does not run scripts in the preview pane |
| `screens.html` | Static gallery of key screens, dark plus one light-mode Beranda comparison |

`index.html` (production) is **not modified**. This redesign is a prototype. Applying it to production is a separate step (section 9).

Design principles drawn from Apple's Human Interface Guidelines and from the patterns in Music, Maps, Photos, and Notes. Nothing is copied from a single app.

1. **Content first.** Numbers (PnL, saldo) are the hero. Chrome stays quiet.
2. **Motion follows the finger.** Every gesture moves its content in the same frame as the touch. Release uses a spring seeded with the finger's velocity.
3. **Every gesture has a visible or menu-based equivalent.** Nothing is reachable only by gesture.
4. **Hierarchy by lightness, not shadow.** Surfaces step up in brightness (#000 → #1C1C1E → #2C2C2E). Shadows appear only on floating menus.

---

## Implementation status (read first)

What the prototype does, and what is only specified. Anything marked **spec** is design intent, not code.

**Built and tested in the prototype (synthetic pointer and touch input in Chromium):**
- Tab swipe with axis lock, edge zone excluded, controls excluded (6.1, 6.11).
- Riwayat row swipe: Koreksi (left, commits), Tandai (right, pins to top). Transaction row: Ubah (right), Hapus (left, reveal, then confirmation dialog).
- Bottom sheet: open at half, drag to full, drag down to dismiss, Kecil / Sedang / Penuh buttons (6.9).
- Long-press (450ms) on a pool opens a context menu with preview. ⋯ buttons open the same menus.
- Wallet long-press (350ms) and drag to reorder, plus Ubah urutan mode with Naik / Turun buttons.
- Chart pinch zoom (1× to 8×), double-tap toggle (1× / 2.5×), one-finger pan when zoomed, + / − buttons.
- Pull-to-refresh with a 64px threshold (touch events).
- Edge swipe back from a 20px left zone on pushed screens (Cari, Pengaturan, Onboarding).
- Onboarding pager with horizontal swipe. Avatar menu with currency. Settings toggles for Getaran, Kurangi gerakan, Kurangi transparansi.

**Spec only, not built in the prototype:**
- Visual pulse fallback for haptics (4.2 / 6.2 / 8.6).
- Shared-element morphs (5.4). Parallax on edge back (6.10).
- Drag-to-action from the context menu (6.5). Reduced-motion arrow for pull-to-refresh (6.8).
- Shimmer skeleton (4.10). Live `aria-live` on metrics (8.1).
- Adjustable long-press timing, swipe threshold, and double-tap tolerance (8.3).
- Range buttons (1H / 1D / 1M / 1T) change the axis label only; the series is mock data.

**Not yet verified:**
- 60fps. The verification pane rendered at about 2 fps, so no frame rate was measured. Needs a device profile.
- Dynamic Type at 200%. Sizes are `rem`-based, but this has not been tested.
- iOS Safari and iOS standalone (touch behavior, edge-back conflicts, haptics). Only Chromium was tested.
- Reduced transparency is verified in Chromium by computed style, not visually on iOS.

---

## 1. Color tokens

All values are dark-mode defaults. Light-mode values are in section 1.3.

### 1.1 Semantic tokens

| Token | Hex | Use |
|---|---|---|
| `--pc-bg` | `#000000` | Page background (true black, OLED-friendly) |
| `--pc-surface-1` | `#1C1C1E` | Cards, grouped lists, sheets |
| `--pc-surface-2` | `#2C2C2E` | Elevated: fields, menus, pressed row, popovers |
| `--pc-surface-3` | `#3A3A3C` | Selected segment, switch track (off). **Not** a text surface for secondary text |
| `--pc-separator` | `#38383A` | Hairline dividers (0.5 pt) |
| `--pc-text` | `#FFFFFF` | Primary text |
| `--pc-text-2` | `#A1A1A6` | Secondary text, captions, meta |
| `--pc-text-3` | `#636366` | Disabled text and decorative chevrons only (exempt from AA: disabled controls; chevrons are decorative and have `aria-hidden`) |
| `--pc-primary` | `#409CFF` | Accent text, links, toggles-on, active tab icon |
| `--pc-primary-fill` | `#0A6CDB` | Filled button background (white label) |
| `--pc-success` | `#30D158` | Positive PnL, live indicator |
| `--pc-warning` | `#FF9F0A` | Stale data, caution |
| `--pc-destructive` | `#FF6961` | Destructive text and icons on dark |
| `--pc-destructive-fill` | `#D70015` | Destructive filled button (white label) |
| `--pc-material` | `rgba(28,28,30,.72)` | Nav bar, tab bar, sheet header (with blur 20px saturate 180%) |
| `--pc-scrim` | `rgba(0,0,0,.5)` | Modal scrim |

### 1.2 Contrast (WCAG 2.2, computed by script, not estimated)

Body text requires 4.5:1. Large text (≥ 17pt bold or ≥ 24pt regular) requires 3:1. Non-text UI boundaries and icons require 3:1.

| Foreground | Background | Ratio | Result |
|---|---|---|---|
| `#FFFFFF` text | `#000000` | 21.00 | AA |
| `#FFFFFF` text | `#1C1C1E` | 17.01 | AA |
| `#FFFFFF` text | `#2C2C2E` | 13.94 | AA |
| `#A1A1A6` secondary | `#000000` | 8.16 | AA |
| `#A1A1A6` secondary | `#1C1C1E` | 6.61 | AA |
| `#A1A1A6` secondary | `#2C2C2E` | 5.42 | AA |
| `#A1A1A6` secondary | `#3A3A3C` | 4.41 | **Fails** body. Do not put secondary text on surface-3 |
| `#409CFF` accent text | `#000000` | 7.42 | AA |
| `#409CFF` accent text | `#1C1C1E` | 6.01 | AA |
| `#409CFF` accent text | `#2C2C2E` | 4.92 | AA |
| `#FFFFFF` on `#0A6CDB` primary fill | — | 5.02 | AA |
| `#FFFFFF` on `#0A84FF` (**current app button**) | — | 3.65 | **Fails** 17px semibold. Replaced by `#0A6CDB` |
| `#30D158` success | `#000000` | 10.39 | AA |
| `#30D158` success | `#1C1C1E` | 8.42 | AA |
| `#FF9F0A` warning | `#1C1C1E` | 8.28 | AA |
| `#FF6961` destructive text | `#000000` | 7.45 | AA |
| `#FF6961` destructive text | `#1C1C1E` | 6.03 | AA |
| `#FF6961` destructive text | `#2C2C2E` | 4.94 | AA (barely) |
| `#FFFFFF` on `#D70015` destructive fill | — | 5.38 | AA |
| `#FFFFFF` on `#FF453A` (system red fill) | — | 3.41 | **Fails** for text. Not used as a fill |
| `#A1A1A6` on `#2C2C2E` field | — | 5.42 | AA |
| `#409CFF` on `#2C2C2E` field | — | 4.92 | AA |
| `#636366` disabled on `#1C1C1E` | — | 2.84 | Exempt (disabled) |
| `#48484A` chevron on `#1C1C1E` | — | 1.86 | Decorative only, `aria-hidden` |

Computed by `design/contrast-check.mjs` (run `node design/contrast-check.mjs`). Re-run it after any token change.

Two corrections to the current app, derived from this table:
- The primary button uses `#0A84FF` with white text, 3.65:1. This fails AA. Use `#0A6CDB` (5.02:1).
- Current inputs already sit on `#2C2C2E` (`--card2`), which passes. Keep that surface for fields. The redesign keeps it.
- The current secondary text `#8E8E93` on `#1C1C1E` computes to 5.22:1, which passes AA. It is not a defect. The redesign moves to `#A1A1A6` for margin on elevated surfaces.

### 1.3 Light-mode variant (comparison only)

Light mode is implemented via `[data-theme="light"]` in `tokens.css`. It is not a full light theme. The brief asked for one light-mode home screen for comparison.

| Token | Light | Note |
|---|---|---|
| `--pc-bg` | `#F2F2F7` | Grouped background |
| `--pc-surface-1` | `#FFFFFF` | Cards |
| `--pc-surface-2` | `#E5E5EA` | Fields |
| `--pc-text` | `#000000` | |
| `--pc-text-2` | `#6E6E73` | 5.07:1 on `#FFFFFF`, 4.54:1 on `#F2F2F7` (computed) |
| `--pc-primary` | `#0A6CDB` | Accent text on white |
| `--pc-success` | `#1E7A34` | 5.40:1 on white, 4.84:1 on the grouped background (computed; `#248A3D` failed at 4.40:1) |

---

## 2. Typography

System font stack: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Segoe UI", Roboto, sans-serif`. On iOS this resolves to SF Pro. On Android it resolves to Roboto. On Windows it resolves to Segoe UI. Pair with `font-variant-numeric: tabular-nums` for every figure so PnL columns align.

Sizes are in `rem` with a root of 17px (Body = 1rem), so the scale follows the user's Dynamic Type or browser text-size setting.

| Style | Size / line | Weight | Tracking | Use |
|---|---|---|---|---|
| Large Title | 34 / 41 | 700 | −0.4 | Tab screen titles (Beranda, Riwayat) |
| Title | 28 / 34 | 700 | −0.3 | Hero metric (saldo), sheet titles |
| Metric | 40 / 46 | 700 | −0.8 | The total saldo number. Tabular |
| Title 3 | 20 / 25 | 600 | −0.2 | Card values (PnL), section headers in hero |
| Headline | 17 / 22 | 600 | −0.4 | Row titles, primary button label |
| Body | 17 / 22 | 400 | −0.4 | Paragraphs, field input |
| Callout | 16 / 21 | 400 | −0.3 | Row values |
| Subhead | 15 / 20 | 400 | −0.2 | Hero sub-line (≈ USD) |
| Footnote | 13 / 18 | 400 | 0 | Section headers (uppercase is **not** used; sentence case reads better in Indonesian) |
| Caption | 12 / 16 | 400 | 0 | Row subtitles, helper text, chart axis labels |

Minimum text size is 12px. Captions at 12px use `--pc-text-2` only.

Dynamic Type check: the layout must work at 200% root size without horizontal scroll or clipped figures. Tabular numbers never wrap; a PnL figure truncates with ellipsis only at 300%.

---

## 3. Spacing, layout, and shape

### 3.1 Grid

8pt base, with a 4pt half-step for icon-to-label gaps only.

| Token | px | Use |
|---|---|---|
| `--pc-s-1` | 4 | Icon to label |
| `--pc-s-2` | 8 | Tight stack |
| `--pc-s-3` | 12 | Row internal gap |
| `--pc-s-4` | 16 | Screen margin, card padding |
| `--pc-s-5` | 24 | Section spacing |
| `--pc-s-6` | 32 | Large section break |
| `--pc-s-7` | 40 | Hero top spacing |

Screen margins are **16pt** for cards and grouped lists, and **20pt** for Large Title text (matches iOS, where titles inset further than list content).

### 3.2 Touch targets

Every interactive element is at least **44×44 pt**. Rows are 52pt tall minimum. Icon-only buttons have a 44pt hit area even when the glyph is 22pt. Segmented control segments are 44pt tall.

### 3.3 Radii (continuous curves)

Use `corner-shape: squircle` where supported (Chromium 139+ and Safari). Fallback is a regular `border-radius`, which is visually close.

| Token | px | Use |
|---|---|---|
| `--pc-r-sm` | 10 | Inputs, select |
| `--pc-r-md` | 14 | Buttons, grouped list container |
| `--pc-r-lg` | 16 | Cards |
| `--pc-r-xl` | 20 | Hero card, bottom sheet top corners |
| `--pc-r-pill` | 999 | Chips, badges, handles |

### 3.4 Elevation and depth

- **Layer by surface lightness**, not shadow: bg `#000` → surface-1 → surface-2.
- Floating menus (context menu, avatar popover) use `0 12px 32px rgba(0,0,0,.55)`.
- Sheets use `0 -8px 32px rgba(0,0,0,.45)` on the top edge only.

### 3.5 Frosted glass (where it adds depth)

Used only on: tab bar, compact nav bar, sheet header, context-menu backdrop. Never on scrolling cards.

```css
.pc-material {
  background: var(--pc-material);
  backdrop-filter: saturate(180%) blur(20px);
  -webkit-backdrop-filter: saturate(180%) blur(20px);
}
@media (prefers-reduced-transparency: reduce), (data-reduce-transparency="on") {
  .pc-material { background: var(--pc-surface-1); backdrop-filter: none; }
}
```

Performance: `backdrop-filter` is not animated. Its element stays in place while the content beneath it moves. Not yet profiled on a device (see Implementation status).

### 3.6 Safe areas

- Top: `padding-top: env(safe-area-inset-top)` on the nav and ticker. Dynamic Island on iPhone 14 Pro and later is covered by the top inset.
- Bottom: tab bar uses `padding-bottom: calc(8px + env(safe-area-inset-bottom))` so the home indicator never overlaps the tab labels.
- Landscape is locked to portrait in the manifest. Viewports from 320px (small Android) to 430px (iPhone Pro Max) are tested.
- `viewport-fit=cover` must be present for the insets to work. It already is in the current app.

---

## 4. Components

Every component lists its states: **default · pressed · disabled · loading · error · empty** where applicable. Pressed for touch is a scale of 0.98 plus a 10% darken, not an opacity fade, because opacity fades read as "disabled" on dark backgrounds.

### 4.1 Buttons

| Variant | Background | Label | Use |
|---|---|---|---|
| Primary (`PcButton--primary`) | `--pc-primary-fill` | `#FFFFFF`, Headline | Save, confirm |
| Tinted (`--tinted`) | `--pc-surface-2` | `--pc-primary` | Secondary actions (Isi dari data live) |
| Plain (`--plain`) | transparent | `--pc-primary` | Inline text actions |
| Destructive (`--destructive`) | `--pc-destructive-fill` | `#FFFFFF` | Hapus |
| Icon (`--icon`) | transparent | `--pc-text` | Toolbar, 44×44 hit area |

| State | Visual |
|---|---|
| Default | As above. Height 50pt, radius 14pt |
| Pressed | `transform: scale(.98)`, background `filter: brightness(.9)` |
| Disabled | Background `--pc-surface-1`, label `--pc-text-3`. `aria-disabled="true"` |
| Loading | Label stays. A 16pt spinner replaces the leading icon. Input locked. `aria-busy="true"` |
| Error | Destructive text beneath the button; shake 3× 6pt, 300ms (removed under reduced motion). Only for failures that belong to no field (connection, stale data); a wrong value is marked on its field (4.4) |

### 4.2 Cards

| Card | Radius | Padding | Notes |
|---|---|---|---|
| Hero | 20 | 20 | Saldo total. Metric style |
| Metric tile | 16 | 14 | Harga SOL, PnL hari ini, PnL total, Posisi DLMM. 2-column grid, 10pt gap |
| Grouped list | 14 | 0 | Rows inside. Hairline separators inset 16pt |

States: default, pressed (metric tile only: surface 2), loading (skeleton, see 4.10), empty.

### 4.3 List rows

Row anatomy: leading (optional icon 40pt or avatar), title (Headline) and subtitle (Caption), trailing value (Callout tabular) plus delta (Footnote), chevron.

| Row | Gestures | Notes |
|---|---|---|
| Riwayat row | Tap → detail sheet. Swipe-left → Koreksi. Swipe-right → Tandai (pin to top) | Trailing: PnL USD and %. See 6.4 |
| Pool row (Posisi aktif) | Tap → detail sheet. Long-press → context menu with preview | Trailing: value in USD |
| Wallet row | Long-press → reorder lift. Tap → detail. Reorder also available via Ubah urutan (move up/down buttons) | Drag handle icon shown in reorder mode |
| Partner row | Tap → partner detail. Swipe-left → Setor/Tarik shortcut | |
| Transaction row (Input) | Swipe-right → Ubah. Swipe-left → Hapus (confirms first) | Hapus is destructive and always confirms |

States: default, pressed (surface 2, 150ms), selected (accent check), loading (skeleton), error (row subtitle in destructive text with an icon), empty (empty state, 4.9).

### 4.4 Inputs

| Input | Surface | Notes |
|---|---|---|
| Text | `--pc-surface-2`, radius 10, height 48 | Placeholder `--pc-text-2` |
| Number (USD, SOL) | Same, `inputmode="decimal"` | Prefix or suffix label in `--pc-text-2` |
| Date | Native `type="date"` | Respects OS picker |
| Select (Partner) | Native `select` styled as field | Long lists open the native picker |
| PIN | `type="password" inputmode="numeric"`, 6 digit boxes | Auto-advance; `autocomplete="off"` |
| Checkbox / toggle | Switch 51×31pt, track `--pc-surface-3` (off), `--pc-success` (on) | Toggle on = green, following iOS convention |

States: default (no border), focus (2pt ring in `--pc-primary`, 2pt offset), filled, disabled (`--pc-text-3`), error (1.5pt inset ring `--pc-destructive` and helper text under the value), loading.

Validation runs on submit and marks every wrong field at once. The first one takes focus and scrolls to the center. A mark disappears as soon as its value is valid. A PIN rejected by the server is marked on the PIN field.

### 4.5 Segmented control

Height 32pt in the existing app, raised to **44pt per segment** here for touch. Background `--pc-surface-2`. Selected segment `--pc-surface-3` with white text, sliding indicator (transform only, 250ms standard easing). Keyboard: arrow keys move selection.

### 4.6 Bottom sheet

- Radius 20 top corners. Background `--pc-surface-1`.
- Grabber 36×5pt, `--pc-surface-3`, 8pt from the top.
- **Snap points:** `peek` (30% viewport), `half` (50%), `full` (92%). Dismiss below peek.
- Header: Title (Title 3) centered, Tutup (plain button) on the right.
- Scroll inside the sheet only when at `full`. Below full, the body scrolls only when `scrollTop > 0`.

States: collapsed (peek), expanded, dragging (no transition, follows finger), dismissing, loading (skeleton body).

### 4.7 Tab bar

Floating liquid-glass capsule, 16pt above the safe area, with Input split out as a round button on its right. The capsule (60pt tall) holds Beranda, Riwayat and Partner (Partner hidden for personal accounts) as icons only (26pt, label in `aria-label`). A translucent `--pc-primary` blob slides under the active tab; it fades out on pages that are not in the capsule. The Input button (60pt circle) is primary-tinted glass with a white plus. Scrolling down slides the whole nav off screen; scrolling up (more than 4pt) or reaching the top brings it back.

States: default, pressed (scale .96, 150ms), selected, disabled (never), badge (live dot on Beranda when data is live: `--pc-success`, pulses opacity only under motion-on).

### 4.8 Navigation bar

- **Large title** on tab roots (34pt). Collapses into the **compact bar** (44pt, centered title, frosted) on scroll past 40pt. Crossfade by opacity and translateY only.
- Back: iOS chevron plus the previous screen's title, 44pt hit area. Edge-swipe is the gesture equivalent (see 6.1).
- Trailing actions: Cari (search icon, 44pt), Pengaturan or avatar (opens menu).

### 4.9 Empty state

Centered in the list area. SF Symbol-style icon 44pt in `--pc-text-2`. Headline "Belum ada data" (or context-specific). Body in `--pc-text-2`. One primary button where there is a clear next step ("Tambah transaksi"). Never a decorative illustration: they slow load and reduce readability (per brief).

Empty states in the prototype:
- Riwayat, search with no match: "Tidak ada hasil untuk "…""
- Partner, no partners: "Belum ada partner"
- Transaksi list: "Belum ada transaksi tercatat"

### 4.10 Loading, skeleton, and error

- **Loading (first load):** skeleton rows at 14pt corner radius, shimmer as an opacity pulse (1.0 ↔ 0.5, 1.2s). Shimmer is opacity-only so it runs on the compositor.
- **Live refresh:** a 6pt dot in the ticker (existing behavior). No spinner over data.
- **Error / stale:** warning banner (`--pc-warning` text on `rgba(255,159,10,.14)`) with a "Coba lagi" plain button. Replaces `#warn`.
- **Offline:** banner at top, uses the last cached snapshot, labeled "Data terakhir: 08.05".

### 4.11 Context menu (long-press)

Floating panel, surface-2, radius 14, width 260. Preview card at top (Title 3 value + subtitle). Items 44pt tall, dividers inset. Destructive item last, in `--pc-destructive`. Backdrop: `--pc-scrim` with 8px blur (blur disabled under reduced transparency).

### 4.12 Toast

Bottom, above the tab bar, surface-2, radius 14, Subhead text. Auto-dismiss 3s. Swipe down or left dismisses. Announced via `role="status"`.

---

## 5. Motion

### 5.1 Tokens

| Token | Value | Use |
|---|---|---|
| `--pc-dur-fast` | 150ms | Pressed states, toggle thumb |
| `--pc-dur-base` | 250ms | Tab indicator, segmented thumb, sheet snap |
| `--pc-dur-slow` | 400ms | Screen push / pop |
| `--pc-ease-standard` | `cubic-bezier(.2, .8, .2, 1)` | Default for CSS transitions |
| `--pc-spring` | stiffness 300, damping 30, mass 1 | Gesture releases (see 5.2) |
| `--pc-spring-soft` | stiffness 180, damping 24 | Pull-to-refresh indicator, ≈ `spring(damping: 0.8)` |

### 5.2 Gesture release (spring)

When the finger lifts, the element continues with its velocity into a damped spring:

```
x'' = −k(x − target) − c·x'      // semi-implicit Euler per rAF frame
k = 300 (stiffness), c = 30 (damping), m = 1
```

Settled when `|x − target| < 0.5px` and `|x'| < 5px/s`. Initial velocity is measured from the last 80ms of pointer samples, which avoids a flick-release feeling sluggish. The prototype implements this in `springTo()` in `prototype.html`.

### 5.3 Frame budget

- All motion is `transform` or `opacity`. No animation of `width`, `height`, `top`, `left`, `box-shadow` or `backdrop-filter`.
- Finger tracking happens in `pointermove` and writes `transform` in a single `requestAnimationFrame` per frame.
- No layout reads inside the animation loop.
- Target: 60fps on a mid-range Android (Snapdragon 680 class) and iPhone SE (2nd gen). Not measured yet. The verification pane rendered at about 2 fps, so frame rate could not be judged there; see Implementation status.

### 5.4 Shared-element transitions

| From | To | Element shared | Status in prototype |
|---|---|---|---|
| Riwayat row | Detail sheet | Date label and PnL value morph into the sheet header | Spec only. Sheet slides up; no morph is built |
| Avatar button | Avatar menu | Menu scales from the avatar's corner (`transform-origin: top right`) | Implemented |
| Metric tile (Harga SOL) | Chart | Value morphs into the chart's selected value | Specified only |
| Pool row | Pool detail sheet | Pool icon | Specified only |

Shared-element transitions are the first thing to cut under time pressure. Each one left out is listed as an open question.

### 5.5 Reduced motion

`prefers-reduced-motion: reduce` **or** the in-app toggle `Kurangi gerakan` sets `html.rm`. Under `rm`:
- Springs apply instantly in the prototype. Production should use a 150ms crossfade.
- Sheet snaps are instant.
- The ticker marquee pauses. Parallax and shimmer are spec only.
- Haptics still fire (they are not motion).

### 5.6 Motion map (production app)

Code: `src/motion.css` (keyframes and entrance patterns), `src/lib/motion.js` (enter and exit), `Roll.svelte` (numbers), `Swap.svelte` (labels).

| Where | Motion |
|---|---|
| Page change | Horizontal slide in the direction of the tab, plus a per-tab icon motion |
| Beranda tiles | Flip down (`data-mo="flip"`) |
| Riwayat tiles | Pop (`data-mo="pop"`) |
| Partner tiles | In from alternating sides (`data-mo="side"`) |
| Lists | Rows slide in one by one; rows below the fold follow the scroll |
| Bars and lines | Bars grow from their base, lines draw from the left |
| Main numbers | Digits fade in and rise one by one |
| Other live numbers | Only the changed digit swaps: the old one fades up, the new one rises in. Digits are never cropped, so no odometer window |
| Numbers changed by a choice | Changed digits hop |
| Sheets, menus, folds | Slide up, scale from the trigger, open their own space |
| Form messages | Wrong fields shake and their message folds open, other errors shake under the button, success draws a check mark |

Cost rules, from measurements on a CPU slowed 4x:
- The digit entrance is limited to the main number of a page. On every number at once it dropped frames on page changes.
- Long lists render in steps, one group per frame.
- Heavy sections of the pool page mount after the page slide has finished.

---

## 6. Gestures

Full map in section 7. This section defines the rules that every gesture follows.

### 6.1 Gesture arbitration (conflict rules)

Several gestures share the same pixels. The arbitration below decides which one owns a touch. It is implemented in `arbitrate()` in `prototype.html`.

| Priority | Condition | Owner | Notes |
|---|---|---|---|
| 1 | Touch starts within **20px of the left edge** on a pushed screen | Edge-swipe back | Overrides everything, including row swipes |
| 2 | Touch starts on the **chart** | Chart (pinch, pan, double-tap) | Chart sets `touch-action: none`. Tab swipe does not fire |
| 3 | Touch starts on a **row** and the first 8px move horizontally | Row swipe | Row owns horizontal; vertical movement is handed to the list |
| 4 | Touch starts on a **sheet** grabber, or a sheet body at `scrollTop = 0` | Sheet drag-to-dismiss or snap | Sheet body with `scrollTop > 0` scrolls normally |
| 5 | Touch starts on a **field, select, or segmented control** | Native control | No gesture interception |
| 6 | Touch starts on **empty content area** and the first 8px move horizontally | Tab swipe | Only on the main content, not on the tab bar |
| 7 | Vertical movement at `scrollTop = 0` on Beranda or Riwayat | Pull-to-refresh | Blocked when a row is open or a sheet is open |

**Axis lock:** after 8px of movement the axis is locked (horizontal or vertical) for the rest of the touch. Diagonal movement under 8px is ignored.

**Edge zone:** 20px on the left edge only, in pushed screens. In tab roots the left edge does nothing, so tab swipe is not blocked there.

### 6.2 Haptics

```js
function haptic(kind) {
  if (!settings.haptics) return;
  if (navigator.vibrate) navigator.vibrate({ light: 8, select: 12, threshold: 20, success: [10, 40, 10], warn: [30, 60, 30] }[kind] ?? 8);
  // Visual pulse fallback for iOS: spec only, not wired in the prototype.
}
```

**Platform limitation:** `navigator.vibrate` is **not supported on iOS Safari or iOS PWAs**. Android Chrome supports it. The visual pulse is the cross-platform fallback. iOS haptics work natively only in native apps, so iOS users get the visual cue only. This is an open question (section 9).

Haptic events:

| Event | Kind |
|---|---|
| Row swipe crosses action threshold (50%) | `threshold` |
| Context menu opens (long-press) | `select` |
| Reorder lift | `select` |
| Reorder drop | `light` |
| Sheet snaps to a point | `light` |
| Tab changes via swipe | `light` |
| Pull-to-refresh triggers | `threshold` |
| Destructive confirm | `warn` |

### 6.3 Rubber-band resistance

When a drag goes past its limit (e.g., a row past its action width, or a pull past the top), displacement is damped:

```
displayed = limit + (1 − 1/(|overshoot| · c / limit + 1)) · limit · sign(overshoot),  c = 0.55
```

This is the same family of curve as UIScrollView. Rows stop at the action width plus about 24px of rubber band.

### 6.4 Row swipe actions

- Actions are revealed by the drag. Each action is 88px wide.
- Commit when the drag passes **50%** of the action width and releases with a velocity < 500px/s toward the action. A fast flick (≥ 500px/s) commits at 25%.
- Commit fires the action and the row collapses. Destructive actions (Hapus) do not auto-commit: they reveal the button and require a tap.
- A row can be closed by tapping elsewhere or by swiping back.

### 6.5 Long-press context menu with preview

- Long-press **450ms** without movement > 10px.
- Haptic `select` at the press. The source row scales to 0.98 while pressed.
- Overlay appears: blurred backdrop, a preview card of the row's contents, and the actions.
- Release on an action runs it. Release elsewhere dismisses. Drag-to-action is spec only; the prototype runs the action on tap.

### 6.6 Drag-to-reorder (wallets)

- Long-press 350ms on a wallet row.
- Lift state: the row scales to 1.03, gains a 16px shadow, and detaches to a higher z-index. Others slide to make room by transform.
- Drop: row returns to rest with spring. Order saves to `localStorage`.
- Accessibility equivalent: **Ubah urutan** opens reorder mode with Naik and Turun buttons on each row. See section 8.

### 6.7 Chart zoom (pinch and double-tap)

Media is not in this product, so the chart stands in for "media" in the brief. The substitute is justified: the only content whose detail a user needs to zoom into is the time series.

- **Pinch:** two pointers. Horizontal zoom factor from the distance ratio. Clamped to 1× through 8×. Centered at the midpoint.
- **Double-tap:** toggles 1× and 2.5×, centered at the tap point. Two taps within 280ms and within 24px.
- **Pan:** at zoom > 1×, one-finger horizontal drag pans. Released with spring.
- **Fallback:** the `+` and `−` buttons zoom. The range buttons `1H 1D 1M 1T` set the time range; in the prototype they change the axis label only, because the series is mock data.
- Pinch and double-tap are blocked during reduced motion only for the animated zoom; the zoom still works, it just changes instantly.

### 6.8 Pull-to-refresh

- Pull at `scrollTop = 0`. Indicator (a 20pt ring) follows the finger with rubber band.
- Threshold 64px. Past threshold: haptic `threshold`, ring spins, then data refreshes. Release below threshold springs back.
- Under reduced motion (spec only): the indicator becomes a static arrow that rotates 180° at the threshold. The prototype keeps its spinner.

### 6.9 Bottom sheet drag and snap

- Drag from the grabber or header anywhere; from the body only when scrolled to the top.
- While dragging, the sheet follows the finger.
- On release, compute projected position `p = y + v · 0.18s` (velocity-aware) and snap to the nearest of `[peek, half, full, dismiss]`.
- Dismiss if the projected position is below `peek` and velocity is downward > 400px/s, or below `peek / 2`.

### 6.10 Edge-swipe back

- Starts inside a 20px left-edge zone on a pushed screen. Screen follows the finger, the previous screen stays static beneath (parallax not built).
- Commits past 40% of the width or at velocity > 500px/s. Otherwise springs back.

### 6.11 Horizontal tab swipe

- Starts on empty content (not a row, chart, or field). Axis lock first. Content translates with the finger. The adjacent tab's content enters from the side.
- Commits past 30% or velocity > 500px/s. Changes the active tab and the tab bar indicator.
- Wraps: swiping past the last tab does nothing (rubber band). Tabs do not wrap.

---

## 7. Gesture map

| # | Gesture | Screen | Action | Fallback (no gesture) | Visible affordance | Screen-reader equivalent | Motion off / toggle |
|---|---|---|---|---|---|---|---|
| G1 | Edge-swipe from left edge | Any pushed screen (Search, Settings, Onboarding, Detail page) | Back | Back button (chevron + title) in nav bar | Chevron in nav bar, previous-screen title | Back button, focusable, `aria-label="Kembali ke {title}"` | Instant transition; back button stays |
| G2 | Horizontal swipe | Tab roots (Beranda, Riwayat, Partner, Input) | Previous or next tab | Tab bar tap | Tab bar, active indicator; first-run coachmark "Geser untuk pindah tab" | Tab bar buttons (role `tab`, arrow-key navigation) | Instant tab change; no content slide |
| G3 | Swipe down on sheet grabber or header | Detail sheet, Input sheets | Dismiss, or snap to a lower point | Tutup button | Grabber 36×5pt, Tutup button | Tutup button, focusable first in sheet | Snaps instant |
| G4 | Drag sheet between snap points (peek/half/full) | Detail sheet | Resize sheet | Snap buttons (Kecil, Sedang, Penuh) in sheet header | Grabber, detent markers | Snap buttons as above | Instant snap |
| G5 | Swipe-left on Riwayat row | Riwayat | Koreksi (opens Input prefilled for that date) | Row ⋯ button → Koreksi | Hint: first row shows a 16px peek on coachmark | ⋯ button → "Koreksi" (custom action list) | Instant reveal |
| G6 | Swipe-right on Riwayat row | Riwayat | Tandai (pin row to top) | Row ⋯ button → Tandai | Pinned rows show pin icon | ⋯ button → "Tandai" | Instant |
| G7 | Swipe-right on transaction row | Input, Transaksi tercatat | Ubah (loads into form) | Row ⋯ button → Ubah | Hint chip on first row | ⋯ button → "Ubah" | Instant |
| G8 | Swipe-left on transaction row | Input, Transaksi tercatat | Hapus (reveals, then confirm sheet) | Row ⋯ button → Hapus | Destructive red action | ⋯ button → "Hapus" (confirms in a dialog) | Instant |
| G9 | Pull down at top | Beranda, Riwayat | Refresh data | Refresh button in nav bar (icon) | Ring indicator; text "Tarik untuk memperbarui" | Refresh icon button, `aria-label="Perbarui data"` | Static arrow (rm) |
| G10 | Long-press row (450ms) | Pool rows (Beranda), Partner rows | Context menu with preview | ⋯ button → same menu | ⋯ icon at row trailing edge | ⋯ button → same actions | Menu appears without scale |
| G11 | Long-press wallet row (350ms) and drag | Beranda, Wallet group | Reorder wallets | Ubah urutan mode with Naik and Turun buttons | "Ubah urutan" link above the group; drag handle icon | Naik, Turun buttons | Instant swap |
| G12 | Pinch on chart | Beranda chart | Zoom time axis | `+` and `−` buttons, range buttons (1H 1D 1M 1T) | `+` and `−` buttons beside chart | Range buttons, `aria-pressed` | Instant zoom |
| G13 | Double-tap on chart | Beranda chart | Toggle 1× and 2.5× zoom | Range buttons | Zoom icon in chart corner (after first use hint) | Range buttons | Instant |
| G14 | One-finger drag on zoomed chart | Beranda chart | Pan time axis | Range buttons; `←` `→` keys when chart focused | Edge fade shows more data exists | Arrow keys on focused chart | Instant pan |
| G15 | Drag the Input segmented control thumb | Input | Switch Setor/Tarik or Koreksi | Tap segment | Thumb | Arrow keys on segmented control | Instant |
| G16 | Pull down a context menu's dismiss | Context menu | Dismiss | Tap backdrop; Escape key | Backdrop | Escape key, `Batal` item | Instant |
| G17 | Swipe away toast | Toast | Dismiss | Auto-dismiss 3s; Tutup in toast | Toast with Tutup text | Toast is `role="status"`, dismiss button | Instant |

Notes on the map:
- Every gesture has a non-gesture equivalent. That is the rule that makes the app usable with switch control and with a screen reader.
- G2 (tab swipe) and G1 (edge swipe back) both use horizontal movement. The arbitration table in 6.1 separates them by start position.

---

## 8. Accessibility checklist

Status is verified in the prototype unless marked **Open**.

### 8.1 Screen readers (VoiceOver, TalkBack)

Web content has no `aria-actions` or shipped custom-action API. Every gesture therefore has a real, focusable control:

- [x] Riwayat, pool, transaction, and partner rows have a **⋯** button with `aria-haspopup="menu"`. It opens the same actions as the swipe and long-press gestures. Wallet rows use the reorder buttons instead.
- [x] Reorder mode exposes **Naik** and **Turun** buttons, not just drag.
- [x] Sheet has **Tutup** and snap buttons (Kecil, Sedang, Penuh) as the first focusable items.
- [x] Tab bar: `role="tablist"`, `role="tab"`, `aria-selected`, arrow keys move between tabs. Swipe has no separate VoiceOver semantic, so it is never the only path.
- [x] Chart: `role="img"` with a text summary of the range and the latest value. Range buttons are the accessible zoom control.
- [ ] Live values update via `aria-live="polite"` on the metric region. Not built.
- [x] Toasts use `role="status"`. Errors use `role="alert"`.
- [x] Decorative icons: `aria-hidden="true"`. Chevrons are decorative.
- [ ] **Open:** VoiceOver's rotor "Actions" menu cannot be populated from the web. The ⋯ button is the fallback. Native wrapper would be required for true custom actions.

### 8.2 Switch control and keyboard

- [ ] Full Tab / Shift+Tab walkthrough not yet done. Controls are real buttons and inputs, so the order should follow the DOM.
- [x] Focus ring: 2pt `--pc-primary`, 2pt offset, visible on all backgrounds (checked at 4.92:1 on field).
- [x] Escape closes the sheet, context menu, and avatar menu.
- [x] No action requires a multi-finger gesture without a single-finger equivalent (pinch → range buttons).
- [x] Long-press always has a tap equivalent (⋯ button).

### 8.3 Motor accessibility

- [x] Touch targets ≥ 44×44pt everywhere, including chevron and ⋯ hit areas.
- [x] Long-press thresholds are 450ms (menu) and 350ms (reorder), fixed.
- [ ] Adjustable timing (**Durasi tekan lama**) and adjustable swipe threshold (**Ambang geser**) are spec only.
- [x] Swipe commits at 50% of the action width, or at 25% on a fast flick (500px/s). Fixed.
- [x] Double-tap tolerance is 280ms and 24px, fixed.
- [x] No gesture ends with a time-limited prompt.

### 8.4 Motion and transparency

- [x] `prefers-reduced-motion` respected. The in-app toggle **Kurangi gerakan** can turn motion off; it cannot turn motion back on when the system asks for reduced motion.
- [x] `prefers-reduced-transparency` respected. In-app toggle **Kurangi transparansi** replaces blur with solid surfaces (`--pc-surface-1`).
- [x] Ticker marquee pauses under reduced motion. Shimmer is spec only.
- [x] No flashing content above 3 flashes per second (live dot pulse is 0.5 Hz).

### 8.5 Text and contrast

- [x] Body text ≥ 4.5:1 (section 1.2).
- [x] Large text (Metric, Title) ≥ 3:1.
- [ ] Dynamic Type / text size at 200%: not yet tested. Sizes are `rem`-based and should scale; verify on device. Figures use tabular numerals.
- [x] Minimum text size 12px.
- [x] No information conveyed by color alone: PnL positive/negative uses `+`/`−` sign and arrow glyph as well as color.

### 8.6 Haptics and sound

- [x] Haptics are optional: **Getaran** toggle in settings. Default on.
- [ ] Visual pulse for haptic events, so iOS users get a cue: specified, not wired in the prototype.
- [x] No sound effects.

### 8.7 Discoverability

- [x] First-run onboarding explains gestures on page 3 with a short list.
- [x] One coach card appears after onboarding ("Coba geser"), dismissed by "Mengerti" and stored as `pc-coached`. Per-gesture coachmarks are spec only.
- [x] A **Panduan gestur** section in Pengaturan lists every gesture in text. It does not yet pair each one with its button.
- [x] Each gesture-only target shows a visual hint (handle, chevron, or ⋯).

---

## 9. Platform facts and open questions

Stated as facts, not assumptions:

1. **iOS haptics on the web.** `navigator.vibrate` is unsupported on iOS Safari and iOS home-screen web apps. Haptic feedback on iPhone is available only in a native wrapper. The prototype falls back to a visual pulse. **Decision needed:** wrap in Capacitor/PWABuilder for native haptics, or accept visual-only on iPhone.
2. **Edge-swipe conflicts with system gestures.** In Safari (not standalone), the system's own back gesture can take the left edge before the page sees it. Android Chrome's back gesture behaves the same way. The edge-back gesture is reliable only in **standalone display mode** (`display: standalone` in the manifest, which this app already sets). The Riwayat and Partner screens never depend on edge-back, so a missed edge-back does not block anything. **Decision needed:** whether to keep the edge-back gesture at all in Safari tab mode.
3. **No shipped custom screen-reader actions on the web.** See 8.1. Real controls are the accepted solution.
4. **Live status bar color.** The app sets `theme-color` to `#000000` and `apple-mobile-web-app-status-bar-style` to `black-translucent`. Under iOS this places content under the status bar. Our top inset handles it. Confirmed in the prototype's safe-area simulation only, not on a physical device.

Open design questions for you:

- **Q1. Riwayat row "Tandai" (pin to top):** the product has no concept of archiving or pinning a day. I used "Tandai" (mark) because it does not imply deletion. Is a mark useful, or should the right swipe be dropped entirely? (Current recommendation: keep, since it is a cheap, reversible way to flag a day for later review.)
- **Q2. Chart "media" substitute:** the brief asked for pinch and double-tap on media. The product has no photos, only a time series. I put zoom on the chart. Confirm that this is the right substitute, or tell me what media you meant.
- **Q3. Drag-to-reorder scope:** only wallets are reorderable. Pools and partners are sorted by value. Should pools be reorderable too?
- **Q4. Shared-element morphs:** three of four transitions in 5.4 are specified but not built. Build them, or ship the simpler crossfade first?
- **Q5. Currency display:** the product now shows Rupiah (per the recent commit). The redesign shows the number with `Rp` prefix and a compact form (`Rp 1,2 jt`) in captions. Confirm the compact format.
- **Q6. PIN flow:** the PIN is re-entered on every write. The redesign keeps this and adds "Ingat PIN di perangkat ini" as a toggle. Confirm the 6-digit length.

---

## 10. Verification

Performed on `prototype.html` in Chromium, served over local HTTP:

- Each gesture driven with synthetic `PointerEvent`s (`pointerType: 'touch'`) through the browser's JavaScript tool. Verified state after each: sheet snap point, row offset, active tab, zoom factor, menu open/closed, reorder order.
- Window errors: none recorded across the gesture runs (sheet, row, tab, long-press, reorder, zoom, pull-to-refresh, edge back, avatar menu, settings, transaction delete).
- Screenshots: onboarding, Beranda (dark and light), Riwayat, empty search, Input, Partner, Pengaturan, and the context menu. The detail sheet was verified by state, not by screenshot.
- Frame timing: not measured. See Implementation status.
- Tested only in Chromium, with synthetic pointer and touch events. Real-device touch behavior on iOS Safari and Android Chrome is an open item.

---

## 11. Handoff

### 11.1 Tokens

`tokens.css` is the source of truth. Import it, then use the variables. Names are prefixed `--pc-` to avoid collisions.

Dark is the default (`:root`). Light is `[data-theme="light"]`. Reduced transparency and reduced motion are driven by `html.rt` and `html.rm` as well as the media queries, so the in-app toggles work.

### 11.2 Component names

Use these names in code and in the Figma/Wonder library if one is made:

| Component | Class prefix | Props / variants |
|---|---|---|
| Button | `PcButton` | `variant` (primary, tinted, plain, destructive, icon), `state` (default, pressed, disabled, loading, error) |
| Card | `PcCard` | `size` (hero, tile, group) |
| List row | `PcListRow` | `leading`, `trailing`, `swipeLeft`, `swipeRight`, `longPress` |
| Input | `PcField` | `type` (text, number, date, select, pin), `state` |
| Switch | `PcSwitch` | `checked` |
| Segmented | `PcSegmented` | `options`, `value` |
| Sheet | `PcSheet` | `snap` (peek, half, full), `title` |
| Tab bar | `PcTabBar` | `tabs`, `active` |
| Nav bar | `PcNavBar` | `title`, `large`, `back`, `trailing` |
| Empty state | `PcEmpty` | `icon`, `title`, `body`, `action` |
| Context menu | `PcContextMenu` | `preview`, `actions` |
| Toast | `PcToast` | `kind` (info, success, warn, error) |
| Skeleton | `PcSkeleton` | `shape` |

### 11.3 Implementation notes

- Chart: draw with SVG. Zoom and pan change the `viewBox` and a `transform` on the path group only. Do not re-render the path data on every frame.
- Springs: use the `spring()` helper in `prototype.html`. In production, the CSS `linear()` easing approximates the same curve without JavaScript, but it does not carry release velocity. Use JS for finger-tracked releases.
- `touch-action`: `pan-y` on rows and lists (lets the page scroll vertically while row swipes read horizontal); `none` on the chart; `manipulation` elsewhere to remove the 300ms click delay.
- Avoid `position: fixed` inside `transform` ancestors. The sheet is a fixed child of `body`.

### 11.4 Mapping to the current app

| Current (`index.html`) | Redesign |
|---|---|
| `.hero`, `.grid .c` | `PcCard size=hero` / `size=tile` |
| `.grp .row` | `PcListRow` in `PcCard size=group` |
| `#sheet`, `#grab`, `#shHead` | `PcSheet` with snap points |
| `nav#nav` | `PcTabBar` |
| `.cnav` (compact title) | `PcNavBar` compact state |
| `.avbtn` and `.avmenu` | Avatar button and `PcContextMenu` anchored to it |
| `.seg` | `PcSegmented` (44pt segments) |
| `.btn` (#0A84FF) | `PcButton variant=primary` (#0A6CDB) |
| `#warn` | `PcToast kind=warn` or inline warning card |
| `.bootld` | `PcSkeleton` in place of the spinner text |

---

## 12. Information architecture: what changed and why

Brief: preserve the current IA unless a change is justified.

| Change | Justification |
|---|---|
| **Kept:** Beranda, Riwayat, Partner, Input tabs | Core features unchanged. Tab order kept |
| **Kept:** Detail as bottom sheet | Already the right pattern. Now with snap points |
| **Kept:** Avatar menu for account and currency | Quick switch belongs in a popover |
| **Added: Onboarding (3 pages)** | First launch has no explanation of currency or gestures. Gestures need a teaching moment |
| **Added: Search** (from Riwayat nav bar) | Riwayat grows with every day. Finding a date or a partner's transaction needs search |
| **Added: Settings screen** | Motion, transparency, haptics, long-press timing, and gesture guide need a home. Avatar menu keeps only quick actions |
| **Added: Empty states** | Missing in the current app. New partners and new users see blank lists |
| **Changed: Input segmented control** from 32pt to 44pt segments | Touch target minimum |
| **Changed: chart range buttons** (1H, 1D, 1M, 1T) | Gives the chart an accessible zoom path. Replaces nothing; the current `seg` toggles data series, which stay as a separate control |
| **Not changed:** the number of tabs (4) | Four is the iOS-recommended maximum for a tab bar of this size and content |

---

## 13. Screen inventory

| Screen | Dark | Light | Prototype route |
|---|---|---|---|
| Onboarding (3 pages) | Yes | No | `#onboarding` |
| Beranda (home / dashboard) | Yes | Yes (comparison) | `#beranda` |
| Riwayat (primary list) | Yes | No | `#riwayat` |
| Detail (history day, sheet) | Yes | No | `#riwayat` → row tap |
| Search | Yes | No | `#cari` |
| Settings | Yes | No | `#pengaturan` |
| Empty state (Riwayat with no match, and Partner with none) | Yes | No | `#riwayat?q=zzz` |
| Input (Setor/Tarik) | Yes | No | `#input` |
| Partner | Yes | No | `#partner` |
| Context menu (pool long-press) | Yes | No | Beranda → long-press a pool |

---

## 14. Sources and method

- Apple Human Interface Guidelines (Layout, Motion, Gestures, Accessibility, Materials, Color) and Dynamic Type sizing.
- Material Design 3 for Android-viewport checks (touch targets, state layers).
- WCAG 2.2 for all contrast values. Ratios computed by script in `scratchpad/`, not estimated.
- Observed patterns in Apple Music (sheet snap points), Apple Maps (bottom sheet detents and velocity), Photos (zoom and double-tap), and Notes (row swipe actions and drag-to-reorder). Patterns were synthesized; no visuals or assets were copied.
