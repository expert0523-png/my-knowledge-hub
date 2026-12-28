# Design System: MingHub — 個人中控台（Personal Command Center）

## 1. Visual Theme & Atmosphere
A crisp, architectural productivity command center built around a Modern Emerald aesthetic with a calibrated high-contrast Dark Mode companion.
- **Density**: Daily App Balanced (6/10) — dense enough to scan a full month calendar, physiological vital signs, and AI skill cards without excessive scrolling, yet breathing with crisp structural borders and clear spatial separation.
- **Variance**: Offset Asymmetric (6/10) — asymmetric Bento compositions (e.g., 8-column primary workspace + 4-column contextual rail) instead of monotonous symmetric 3-column grids.
- **Motion**: Fluid CSS & Restraint (5/10) — tactile button feedback, crisp transitions (`180ms cubic-bezier(0.22, 1, 0.36, 1)`), subtle live-sync pulse indicator on health telemetry, zero distracting bounce animations.

## 2. Color Palette & Roles

### Light Mode (Primary Daytime Workspace — Calendar & Planning)
- **Canvas Slate** (`#F4F6F8`) — Primary app shell background, subtle cool neutral depth
- **Pure Surface** (`#FFFFFF`) — Elevated cards, calendar grid cells, modals, and input surfaces
- **Subtle Panel** (`#F8FAFC`) — Collapsible sidebar rail and secondary toolbars
- **Charcoal Ink** (`#111827`) — Primary headings, calendar dates, and high-priority metrics
- **Muted Steel** (`#475569`) — Secondary labels, metadata, timestamps, and descriptions
- **Crisp Divider** (`#CBD5E1`) — Visible 1px structural borders for calendar grids, sidebars, and cards (never ultra-faint invisible gray)
- **Emerald Primary** (`#059669`) — Single primary accent for active navigation, primary CTAs, today indicator, and focus rings
- **Emerald Soft Tint** (`rgba(5, 150, 105, 0.10)`) — Harmonious selected-state pill fill paired with `rgba(5, 150, 105, 0.35)` border (never harsh black pills on light mode)
- **Holiday Rose Tint** (`#FFF1F2`) & **Holiday Rose Text** (`#BE123C`) — Taiwan weekends and national holidays
- **Makeup Amber Badge** (`#FEF3C7` / `#B45309`) — Taiwan DGPA 補班日 indicator

### Dark Mode (High-Contrast Nighttime Workspace — Health & Late-Night Prompting)
- **Obsidian Canvas** (`#0B1117`) — Primary deep off-black background (never pure `#000000`)
- **Elevated Slate** (`#131B24`) — Primary card and calendar grid surface
- **Panel Surface** (`#1A2430`) — Sidebar, floating modals, and nested wells
- **Crisp Dark Divider** (`#2D3B4E`) — Visible 1px borders separating grids and modules
- **Ivory Ink** (`#F1F5F9`) — Primary readable text
- **Cool Muted** (`#94A3B8`) — Secondary metadata and axis labels
- **Emerald Luminous** (`#10B981`) — Single primary accent calibrated for dark surfaces
- **Emerald Dark Tint** (`rgba(16, 185, 129, 0.16)`) — Active state highlight

### Semantic Telemetry Accents (Restricted Strictly to Health Data Visualization)
- **Heart / BP Coral** (`#E11D48` light / `#FB7185` dark)
- **SpO2 / Recovery Sky** (`#0284C7` light / `#38BDF8` dark)
- **Sleep Indigo** (`#4F46E5` light / `#818CF8` dark)
- **Stress / Strain Amber** (`#D97706` light / `#FBBF24` dark)

## 3. Typography Rules
- **Display & UI Sans**: `Geist`, `Noto Sans TC`, sans-serif — Track-tight (`-0.02em`) for section headings (`20px–24px`, weight 600–700). Clean weight-driven hierarchy without oversized hero text.
- **Body**: `Geist`, `Noto Sans TC`, sans-serif — Minimum `13px–14px` for interactive lists and calendar pills (`14px–15px` for prose/prompts), line-height `1.55`.
- **Monospace (Metrics, Code, Slash Commands, Timestamps)**: `JetBrains Mono`, monospace — Tabular numerals (`font-variant-numeric: tabular-nums`) mandatory for all health metrics (BP, HR, SpO2, Sleep), dates, and slash command previews.
- **Banned**: `Inter`, generic serif fonts (`Times New Roman`, `Georgia`, `Garamond`), pure black text, and low-contrast tiny `10px` body text.

## 4. Component Stylings
- **Navigation Rail & Top Bar**:
  - Desktop (`>= 768px`): Collapsible `240px` left sidebar (`68px` collapsed icon rail) with clear 1px right border (`#CBD5E1` / `#2D3B4E`), grouping the 5 core modules + collapsible calendar filter list + collapsible "今日／近 7 天行程" agenda panel at bottom-left. Calendar main canvas occupies **100% remaining width** with no redundant right-side health/prompt cards. Single-row slim top toolbar (`56px`, all controls strictly `whitespace-nowrap`) showing date controls + compact clickable Health Mini-Pill (Sleep / HR / SpO2 → links to `/health`). On `xl:`, toolbar actions pair icons with 2-character Traditional Chinese labels (`備忘`, `列印`, `深色`, `設定`).
  - Mobile (`< 768px`, iPhone 16 Pro): Two-row clean top header (Row 1: menu + title + icon actions; Row 2: date nav + view switcher) with `safe-top` and zero `backdrop-filter: blur` on the top bar; fixed bottom navigation bar with `max(1rem, env(safe-area-inset-bottom, 1rem))`.
- **Buttons**: Flat architectural finish, zero outer neon glow. Primary button uses solid Emerald Primary (`#059669`) with crisp white text and tactile `active:translate-y-[1px]`. Secondary buttons use crisp 1px border (`#CBD5E1` / `#2D3B4E`) on surface fill. Minimum `40px–44px` touch target on mobile.
- **Cards**: Crisp `16px` (`rounded-2xl`) corners, 1px visible border (`#CBD5E1` / `#2D3B4E`), subtle ambient shadow (`0 1px 3px rgba(15, 23, 42, 0.06)`). Never use borderless white-on-white cards that disappear on bright displays.
- **Modals & Floating Panels**: Centered floating cards (`rounded-2xl`, `z-[60]`) above drawers (`z-50`), comfortable bottom breathing room (`pb-6`), backdrop click & layered `Esc` dismissal.
- **Inputs & Structured Prompt Forms**: Label strictly above input, helper/variable chips inline, focus ring in Emerald Primary (`ring-2 ring-emerald-600/30`). Start/End date-time rows stacked full-width for zh-TW readability.
- **Loaders & Empty States**: Layout-matched skeletal shimmer blocks (no generic circular spinners) and composed actionable empty states.

## 5. Layout Principles
- **Viewport Stability**: Always use `min-h-[100dvh]` / `h-[100dvh]` (never `100vh`) to prevent iOS Safari dynamic address bar clipping.
- **Overflow-Safe Grids**: Every multi-column CSS Grid (7-column calendar, Bento dashboard, Skill board) MUST use `minmax(0, 1fr)` with `min-w-0 overflow-hidden` on grid children so long Traditional Chinese strings never distort columns or cause horizontal scroll on iPad (`820px`) or iPhone 16 Pro (`393px`).
- **Asymmetric Bento Proportions**: Use 12-column grid splits (e.g., `8 + 4` or `7 + 5`) rather than 3 identical equal-width cards.
- **Single-Page A4 Landscape Print**: Calendar view supports `.no-print` chrome hiding and `@page { size: A4 landscape; margin: 6mm; }` single-page print fidelity.

## 6. Motion & Interaction
- **Micro-Transitions**: Hardware-accelerated `transform` and `opacity` only (`150ms–220ms`).
- **Live Sync Indicator**: Subtle emerald pulse dot next to Garmin last-sync timestamp.
- **Desktop vs Mobile Ergonomics**: Desktop single-click highlights calendar event (`ring-2 ring-offset-1`), double-click opens detail modal; mobile single-tap opens detail modal directly.

## 7. Anti-Patterns (Banned)
- No AI purple/blue neon gradients or glowing button shadows.
- No pure `#000000` backgrounds or harsh black active pills (`bg-slate-900`) on light mode.
- No ultra-faint `border-slate-100` dividers that vanish on high-brightness monitors.
- No `Inter` font or serif fonts in dashboard UI.
- No duplicate settings controls (e.g., Dark Mode lives in the top toolbar only, not duplicated inside Settings modal).
- No emojis as UI icons (use crisp `lucide-react` stroke icons exclusively).
- No fabricated vanity SLA metrics ("99.98% Uptime", "124ms Latency") or AI copy clichés ("Elevate", "Unleash", "Next-Gen").
