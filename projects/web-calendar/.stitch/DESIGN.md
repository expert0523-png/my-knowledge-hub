---
name: TreeCal Shared Calendar
colors:
  surface: '#ffffff'
  surface-dim: '#f1f5f9'
  surface-bright: '#ffffff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f8fafc'
  surface-container: '#f1f5f9'
  surface-container-high: '#e2e8f0'
  surface-container-highest: '#cbd5e1'
  on-surface: '#0f172a'
  on-surface-variant: '#475569'
  inverse-surface: '#0f172a'
  inverse-on-surface: '#f8fafc'
  outline: '#94a3b8'
  outline-variant: '#cbd5e1'
  surface-tint: '#10b981'
  primary: '#10b981'
  on-primary: '#ffffff'
  primary-container: '#ecfdf5'
  on-primary-container: '#065f46'
  inverse-primary: '#34d399'
  secondary: '#3b82f6'
  on-secondary: '#ffffff'
  secondary-container: '#eff6ff'
  on-secondary-container: '#1e40af'
  tertiary: '#f59e0b'
  on-tertiary: '#ffffff'
  tertiary-container: '#fffbeb'
  on-tertiary-container: '#92400e'
  error: '#f43f5e'
  on-error: '#ffffff'
  error-container: '#fff1f2'
  on-error-container: '#9f1239'
  background: '#ffffff'
  on-background: '#0f172a'
  surface-variant: '#f1f5f9'
typography:
  display-lg:
    fontFamily: Noto Sans TC
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Noto Sans TC
    fontSize: 18px
    fontWeight: '700'
    lineHeight: 26px
    letterSpacing: '0'
  body-base:
    fontFamily: Noto Sans TC
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: '0'
  body-bold:
    fontFamily: Noto Sans TC
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: '0'
  label-caps:
    fontFamily: Noto Sans TC
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.02em
  micro-badge:
    fontFamily: Noto Sans TC
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 14px
    letterSpacing: '0'
rounded:
  sm: 0.375rem
  DEFAULT: 0.75rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  gutter: 12px
  margin-mobile: 12px
  margin-desktop: 20px
---

# Design System: TreeCal 共享行事曆

## 1. Visual Theme & Atmosphere

TreeCal embodies a crisp, approachable, and ultra-legible shared family & team calendar aesthetic inspired by TimeTree and modern productivity suites. Anchored by a clean pure-white canvas (`#ffffff`) and cool slate hairlines (`#cbd5e1` / `#e2e8f0`), the interface prioritizes effortless spatial scanning across dense monthly grids, weekly schedules, and daily agendas without visual fatigue.

The signature personality comes from its vibrant **Fresh Emerald** (`#10b981`) brand accent paired with translucent, left-bordered **Soft Event Pills** (`14%` opacity tint with a `3px` solid left bar and deep matching text). The design also natively supports full Dark Mode (`#0f172a` slate surfaces) and three alternate visual themes (Ocean Blue `#2563eb`, Muji Paper Minimal `#f7f6f2` / `#57534e`, and Lavender Pastel `#a855f7`), while keeping Traditional Chinese (`zh-Hant`) Taiwan holiday and lunar calendar metadata crisp and harmonious.

## 2. Color Palette & Roles

### Primary Foundation
- **Pure Canvas White** (`#ffffff`): Main calendar grid, sidebar panel, top navigation bar, and modal surfaces in light mode.
- **Cool Slate Mist** (`#f8fafc` / `#f1f5f9`): Subtle segmented control tracks, hover backgrounds, secondary badges, and weekend/off-month cell tinting.
- **Crisp Divider Slate** (`#e2e8f0` / `#cbd5e1`): Hairline calendar grid borders, sidebar right border, and card outlines.
- **Deep Midnight Slate** (`#0f172a` / `#1e293b`): Dark mode primary canvas and elevated panel surfaces.

### Accent & Interactive
- **Fresh TreeCal Emerald** (`#10b981`): Primary brand icon, active CTA buttons ("新增行程", FAB), today's date highlight, and selection focus rings.
- **Deep Forest Emerald** (`#059669` / `#065f46`): Hover states for primary buttons and high-contrast foreground text on soft emerald pills.
- **Soft Emerald Tint** (`#ecfdf5`): Light accent containers and active filter highlights.

### Typography & Text Hierarchy
- **Ink Slate** (`#0f172a`): Primary headings, month/year titles, day numbers, and active labels.
- **Muted Slate** (`#475569` / `#64748b`): Secondary labels, sidebar section headers, toolbar icon buttons, and timestamps.
- **Subtle Pewter** (`#94a3b8`): Off-month dates, keyboard shortcut hints, and placeholder text.

### Functional States & Category Event Labels
- **Family Emerald** (`#10b981` / text `#065f46`): Default family daily events (`家庭日常`).
- **Sky Blue** (`#3b82f6` / text `#1e40af`): Chores & reminders (`提醒待辦`).
- **Warm Amber** (`#f59e0b` / text `#92400e`): Outings, dining (`出遊聚餐`), and Keep memo notification badges.
- **Coral Rose** (`#f43f5e` / text `#9f1239`): Anniversaries (`重要紀念`), Taiwan public holidays, unread activity badges, and destructive actions.
- **Royal Violet** (`#8b5cf6` / text `#5b21b6`): Work meetings (`會議`).
- **Bright Cyan** (`#06b6d4` / text `#155e75`): Operations & deployment schedules (`維運排程`).
- **Blossom Pink** (`#ec4899` / text `#9d174d`) & **Neutral Slate** (`#64748b` / text `#334155`): Additional preset label colors.

## 3. Typography Rules

### Hierarchy & Weights
- **Font Family**: System CJK-first sans-serif stack (`-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif`) for crisp Traditional Chinese rendering and zero layout shift.
- **App / Auth Title (`24px`, Bold `700`)**: Brand lockup on Auth screen and primary page titles.
- **Month / View Heading (`18px–20px`, Bold `700`)**: Top bar date indicator (e.g., `2026年12月`) with tight optical balance.
- **Section & Modal Headings (`14px–16px`, Semibold `600`)**: Sidebar accordion headers, drawer titles, and dialog headers.
- **Body & Event Titles (`12px–14px`, Regular `400` / Medium `500`)**: Readable schedule items, form inputs, and descriptions.
- **Micro Labels & Calendar Cells (`10px–11px`, Medium `500`–Semibold `600`)**: Event pills inside month grid cells, lunar dates, holiday tags, and multi-day badges (`1/3`).

### Spacing Principles
- Compact vertical rhythm in the calendar grid (`4px` base unit) so each day cell displays date, lunar/holiday indicator, and 3–4 event pills cleanly on a single desktop viewport without scrolling.
- Generous padding (`12px–16px`) inside sidebars, drawers, and modals for comfortable touch and mouse ergonomics.

## 4. Component Stylings

### Buttons
- **Primary CTA**: Solid Emerald (`#10b981`, hover `#059669`), white semibold text, `rounded-xl` (`12px`), subtle emerald shadow.
- **Toolbar Icon Buttons**: Ghost buttons with `rounded-xl` (`12px`), `text-slate-600`, light `bg-slate-100` hover state, optional notification badge pill (`bg-rose-500` or `bg-amber-500`) anchored top-right.
- **Segmented View Switcher (`月 / 週 / 日`)**: `bg-slate-100` track (`rounded-xl`, `p-0.5`), active segment elevated with `bg-white shadow-2xs font-semibold rounded-lg`.
- **Mobile FAB**: `56×56px` circular Emerald button (`rounded-full`) fixed bottom-right with soft colored drop shadow.

### Cards & Calendar Grid
- **Month Grid**: Full-height 7-column CSS grid with hairline `1px` slate dividers, crisp weekday header strip (`一` through `日`), and equal-height cells. Today's date is highlighted with a circular Emerald badge (`#10b981`, white text).
- **Soft Event Pills**: Custom `.event-soft-pill` styling with `14%` tinted background, `3px` solid left accent stripe, rounded corners (`4px–6px`), single-line truncated title, optional time prefix and multi-day fraction badge.
- **Modals & Slide-Over Drawers**: Clean white cards (`rounded-2xl` / `rounded-3xl`) with subtle `border-slate-200/80` and soft elevation shadows (`shadow-xl`), sliding smoothly for Event Details, Keep Memo List, and Activity Feed.

### Navigation
- **Left Collapsible Sidebar (`288px` / `w-72`)**: Houses TreeCal brand mark, collapsible "我的行事曆" (Shared Calendars with colored checkboxes & invite codes), "標籤篩選" (Color Labels), and "即將到來" (Upcoming Events list). Collapses cleanly on desktop and becomes a slide-out drawer on mobile.
- **Top Sticky Header**: Left side holds sidebar toggle, Today button, Prev/Next chevrons, and clickable Month/Year picker; right side holds View Mode switcher, Activity Bell, Keep Notes, Print, Dark Mode toggle, Search, Settings, and Primary "+ 新增行程" button.

### Inputs & Forms
- Rounded `12px` (`rounded-xl`) borders in `slate-200`, transitioning to `2px` Emerald focus ring (`focus:ring-emerald-500`).
- Compact label-above-input layout with clear touch targets (`py-2.5 px-3.5`).

## 5. Layout Principles

### Grid & Structure
- **Full-Viewport App Shell (`h-[100dvh]`)**: Flex row layout pairing a fixed-width `288px` left sidebar with a `flex-1` main calendar workspace (top header + full-bleed calendar grid).
- **Responsive Breakpoints**: Mobile-first Tailwind breakpoints (`md: 768px`, `xl: 1280px`, `2xl: 1536px`). On mobile, header splits into two ergonomic rows (Row 1: menu, month title, utility icons; Row 2: Today/arrows, visible calendar pill, 月/週/日 switcher) and primary create moves to a bottom-right FAB.

### Whitespace Strategy
- Base unit: `4px`.
- High information clarity in the calendar grid with minimal chrome overhead, balanced by breathing room in the sidebar and modals.
- Single-page A4 landscape `@media print` layout built in.

## 6. Design System Notes for Stitch Generation

### Language to Use
- "Clean, airy, modern shared family calendar web app"
- "Crisp white workspace with cool slate hairline grid dividers and vibrant emerald accents"
- "Soft translucent pastel event pills with crisp left color accent bars"
- "Traditional Chinese (zh-Hant) interface with subtle lunar date and holiday indicators"

### Color References
- Brand Primary: Fresh TreeCal Emerald (`#10b981`)
- Canvas: Pure White (`#ffffff`) and Cool Slate Mist (`#f8fafc` / `#f1f5f9`)
- Text: Ink Slate (`#0f172a`) and Muted Slate (`#475569`)
- Category Accents: Emerald (`#10b981`), Sky Blue (`#3b82f6`), Warm Amber (`#f59e0b`), Coral Rose (`#f43f5e`), Royal Violet (`#8b5cf6`), Bright Cyan (`#06b6d4`)

### Component Prompts
- **Calendar Dashboard**: "Full-viewport desktop shared calendar app with a collapsible 288px left sidebar (shared calendars, color label filters, upcoming events) and a spacious 7-column monthly calendar grid featuring soft tinted left-bordered event pills and a circular emerald highlight on today's date."
- **Top Toolbar**: "Slim sticky top header bar with Today button, previous/next month chevrons, bold month-year title, segmented Month/Week/Day switcher, subtle icon buttons for Activity, Keep Notes, Print, Dark Mode, Search, Settings, and a prominent emerald New Event CTA button."

### Incremental Iteration
- Explore visual variants by adjusting atmosphere (e.g., warmer editorial stationery feel, glassmorphic frosted sidebar, elevated card-based day cells, or refined high-contrast dark mode) while preserving the core 7-column calendar legibility and left-accent event pill hierarchy.
