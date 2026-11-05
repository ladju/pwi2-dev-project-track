# DESIGN.md: PWI2 Plant 4 Serang Footwear Development ERP

## Phase 0: Brief
- **Subject**: PWI2 Dev Project Track ERP (PT Parkland World Indonesia 2, Plant 4 Serang, Banten).
- **Audience**: Two distinct plant roles with tailored views:
  1. **Process PICs (Stations 01 to 06)**: Floor supervisors who only need their own **Outstanding Station Queue** (`0.5 pr` Left/Right shoe handoffs, Cutting to Subcont or Preparation routing, and Shortfall closure) plus a 1-click toggle to the **Workshop Load Summary**.
  2. **Super Admin / Development Directors (PIN `1234`)**: Need an immediate, calm **Workshop Load Summary** on first load, with progressive disclosure into the 8 Development Stages (`GTM 1` to `XTR`), mandatory FST Lab Gate, AWB Material Arrival Tracker, and BOM costing.
- **Stack**: Existing Vite + React 19 + TypeScript + Tailwind v4 project, enhanced with custom design tokens, Big Shoulders Display + Plus Jakarta Sans + JetBrains Mono typography, choreographed page/tab curtain transitions, rolled index labels (`.roll`), pointer-flood CTAs, and a live 6-station conveyor driver with full `prefers-reduced-motion` support.

---

## Phase 1: Concept Selection

| Territory | Concept | Anchor | Signature Moment | Scores (O / F / Fe / P) |
|---|---|---|---|---|
| **A. Material of Profession** | **The Pattern Table & Last Ticket**: Every screen is composed like a footwear pattern-cutter's CAD table and physical Tyvek sample tag stamped at each station (`01` to `06`) in `0.5 pr` increments. | Footwear sample rooms track shoes via physical Tyvek tags attached to the shoe last, stamped at each of the 6 stations. | Live 6-Station Conveyor Spec Bar where clicking any station or style snaps the Spec Loupe onto that station's active pair load. | **5 / 5 / 5 / 1** (Selected) |
| **B. Process Metaphor** | **The 6-Station Die Press**: Each process is a mechanical press that locks until upstream pairs arrive. | Sequential 6-step footwear sample line with optional Subcont bypass. | Mechanical gate lock release on FST pass. | 4 / 4 / 4 / 2 |
| **C. Place & Culture** | **Serang Plant 4 Shift Board**: Industrial WIB factory floor telemetry board. | Plant 4 Serang operates on Waktu Indonesia Barat (WIB) shift targets. | Live WIB shift ticker and station load meter. | 3 / 4 / 5 / 3 |

### Concept Card
```
Idea:        The interface is a footwear pattern-engineer's CAD spec table and physical Last Ticket stamped across 6 workshop stations in 0.5-pair tolerances.
Metaphor:    Vulcanized carbon rubber, Tyvek sample tags, steel cutting dies, and safety-orange last stamps at Plant 4 Serang.
Signature:   Interactive 6-Station Workshop Conveyor & Spec Matrix with continuous idle flow pulse, rolled station labels, and instant station isolation.
Emotion:     Industrial Swiss-Indonesian precision: calm, tactile, zero-clutter orientation in under 3 seconds.
Motion verb: Stamp and Index (crisp cubic-bezier(0.16, 1, 0.3, 1) mechanical slides, .roll label shifts, and curtain tab wipes).
Screenshot:  The Workshop Load Summary poster header paired with the 6-station architectural load grid and live 0.5-pair spec ledger.
```

---

## Phase 2: Art Direction System

### 1. Palette (Named Hex Roles, WCAG AA Verified)
- **Dark Theme (Vulcanized Carbon Default)**:
  - `--ground`: `#0A0B0E` (Vulcanized outsole carbon)
  - `--surface`: `#111318` (Milled aluminum die block)
  - `--surface-elevated`: `#171A21` (Elevated spec card)
  - `--ink`: `#F4F3EF` (Raw Tyvek chalk white, 17.6:1 contrast on ground)
  - `--muted`: `#9CA3AF` ( Machined steel grey, 7.5:1 contrast on ground)
  - `--line`: `rgba(244, 243, 239, 0.12)` (1px CAD pattern hairline)
  - `--accent`: `#FF4D00` (International Last-Tag Signal Orange)
  - `--ok`: `#10B981` (FST Passed / Completed Emerald)
  - `--warn`: `#F59E0B` (Bottleneck Amber)
  - `--curtain`: `#0A0B0E`
- **Light Theme (Tyvek Sample Tag Paper)**:
  - `--ground`: `#F4F3EF` (Unbleached Tyvek tag stock)
  - `--surface`: `#FFFFFF` (Clean spec sheet)
  - `--surface-elevated`: `#EAE8E1` (Pressed card stock)
  - `--ink`: `#0D0E11` (Carbon stencil ink, 17.4:1 contrast on ground)
  - `--muted`: `#4B505B` (Graphite spec note, 7.2:1 contrast on ground)
  - `--line`: `rgba(13, 14, 17, 0.14)` (1px ruled drafting line)
  - `--accent`: `#D93800` (Deep Signal Stamp Orange, 5.1:1 contrast with white text)

### 2. Typography
- **Display (`--f-display`)**: `'Big Shoulders Display'`, condensed industrial grotesk for mega station numbers (`01` to `06`), poster headlines, and pair counters (`letter-spacing: -0.03em`, `line-height: 0.9`).
- **Text (`--f-sans`)**: `'Plus Jakarta Sans'`, clean geometric humanist sans for UI controls, style names, and operational clarity (`16px` base, `1.5` leading).
- **Data / Timecode (`--f-mono`)**: `'JetBrains Mono'`, `tabular-nums` for `0.5 pr` quantities, SKU codes, AWB numbers, and live `MM/DD/YYYY` WIB timestamps.

### 3. Grid, Shape & Rhythm
- **Grid**: 12-column architectural CSS grid with exposed `1px solid var(--line)` CAD hairlines and four-corner metadata anchoring.
- **Shape**: Precision `6px` (`rounded-md`) industrial chamfers on controls and `10px` (`rounded-lg`) on outer spec frames. No blurry SaaS glass blobs or purple gradients.
- **Micro-Interactions**:
  - Primary CTAs & Nav tabs use `.roll` dual-span vertical label roll and `.btn-stamp` slide fill on `@media (hover: hover)` and `:focus-visible`.
  - Under `prefers-reduced-motion: reduce`, all movement and idle conveyor pulses stop immediately and states resolve via crisp underline/fill contrast.

### 4. Genericness Test & Changes Made
- *Question*: Would a generic AI model produce three identical rounded SaaS KPI cards and a cluttered 3-row navbar?
- *Fix*: Replaced generic SaaS cards with an **Architectural Poster Header + 6-Station Die-Stamped Conveyor Matrix** (`01` to `06`) with oversized `Big Shoulders Display` station numerals, live conveyor flow indicators, and a role-adaptive top bar that shows Process PICs **only** their `My Outstanding Queue` and `Workshop Load Summary`.
