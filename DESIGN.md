---
name: CascadiaEM Watch Center Suite — Design System
version: 2.0.0
canonical_mode: dark
effective_date: 2026-08-12
status: OFFICIAL — This document supersedes all prior versions. The implementation is the canonical reference.
---

# CascadiaEM v8 — Design System Specification

## Brand Identity

This design system is built for **mission-critical reliability and institutional authority** in emergency operations environments. It is used by emergency managers, first responders, incident commanders, and field personnel during active incidents, exercises, and planned events.

**Core Brand Pillars:**
- **Vigilance** — Dark, high-contrast UI that reads clearly under any lighting condition including outdoor daylight and dim EOC environments.
- **Authority** — Bold, uppercase typography and structured layouts that convey command and control.
- **Precision** — Strict grid alignment, monospace data elements, and unambiguous status indicators.
- **Urgency** — Strategic use of color reserved for operational meaning, never decoration.

---

## Mode & Color System

### Canonical Mode: DARK

CascadiaEM operates exclusively in dark mode. This is a deliberate operational decision — dark mode reduces eye strain during extended watch shifts, provides better visibility in low-light EOC environments, and is industry-standard for tactical and command-center software.

**Do not introduce light-mode variants.** All new components must be built for the dark theme only.

### Color Palette

| Token | Value | Usage |
|---|---|---|
| `--command-bg` | `#09090b` | Application background (zinc-950 equivalent) |
| `--card-bg` | `rgba(18, 18, 22, 0.85)` | Glass-card surface background |
| `--border-color` | `rgba(63, 63, 70, 0.4)` | Default card/container border |
| `--text-primary` | `#f4f4f5` | Primary body text (zinc-100) |
| `--text-secondary` | `#a1a1aa` | Secondary/description text (zinc-400) |
| `--text-muted` | `#52525b` | Muted labels, placeholders (zinc-600) |

### Brand Gold (Canonical — Single Source of Truth)

> [!IMPORTANT]
> **The brand gold is `#e0a905` — used everywhere.** Do NOT use `#ffd000`, `#d4af37`, `amber-500`, or any other gold variant. Reference `var(--cem-gold)` in CSS or `style={{ color: 'var(--cem-gold)' }}` in React. The Tailwind `amber-500` class may only be used for warning/caution status states — never as brand gold.

| Token | Value | Usage |
|---|---|---|
| `--cem-gold` | `#e0a905` | Brand accent — active states, logo text, key labels, primary CTA borders |
| `--cem-gold-dim` | `#b98a04` | Hover/pressed state of gold elements |
| `--cem-gold-glow` | `rgba(224, 169, 5, 0.15)` | Glow shadow behind gold-accented containers |
| `--cem-gold-subtle` | `rgba(224, 169, 5, 0.08)` | Very light gold tint for active/selected backgrounds |

### Semantic Status Colors

These colors carry operational meaning and must never be repurposed decoratively.

| Color | Usage |
|---|---|
| `#00a82d` (Green) | ACTIVE / DISPATCHED / ONLINE / SAFE |
| `#e0a905` (Gold) | RELEASED / STANDBY / STAGING |
| `#d90000` (Red) | ON SCENE / CRITICAL / EMERGENCY / ALERT |
| `#555555` (Gray) | UNKNOWN / OFF-DUTY / INACTIVE |
| `#0ea5e9` (Cyan) | IN TRANSIT / MOVING / LIVE DATA |
| `#8b0000` (Dark Red) | LOG OUT button, destructive actions |

### Neutral Scale (Tailwind Zinc)

| Zinc Class | Value | Usage |
|---|---|---|
| `zinc-950` | `#09090b` | App background, deepest surface |
| `zinc-900` | `#18181b` | Cards, elevated surfaces |
| `zinc-800` | `#27272a` | Borders, dividers |
| `zinc-700` | `#3f3f46` | Scrollbar thumbs |
| `zinc-600` | `#52525b` | Muted text |
| `zinc-400` | `#a1a1aa` | Secondary labels |
| `zinc-100` | `#f4f4f5` | Primary text |

---

## Typography

### Font Stack

Three fonts compose the professional typography system. All are loaded via Google Fonts in `index.html`.

| Font | CSS Variable | Usage |
|---|---|---|
| **Atkinson Hyperlegible Next** | `--font-headline` | `h1`, `h2`, `h3`, `h4` — headlines, module titles, critical section labels. Designed for maximum character differentiation in high-stress environments. |
| **Inter** | `--font-sans` | Body text, buttons, form fields, navigation labels, descriptions — the primary UI font. |
| **IBM Plex Mono** | `--font-mono` | Timestamps, incident IDs, log entries, radio designations, coordinates, code. Apply via `font-mono` Tailwind class or `code`/`time`/`kbd` elements. |

> [!WARNING]
> **Do not use `font-family: Arial !important`** or any other `!important` font override. This was removed in v8.2 and must not return. Fonts cascade naturally through the CSS variables.

### Type Scale

| Role | Font | Size | Weight | Class |
|---|---|---|---|---|
| Module Title | Atkinson Hyperlegible Next | `text-3xl` | `font-black` | `h1` |
| Section Header | Atkinson Hyperlegible Next | `text-lg` | `font-black uppercase` | `h2` |
| Sub-header | Inter | `text-sm` | `font-bold uppercase tracking-widest` | — |
| Body Text | Inter | `text-sm` | `font-medium` | — |
| Status Label | Inter | `text-xs` | `font-extrabold uppercase tracking-widest` | — |
| Tiny Label | Inter | `text-[10px]` | `font-black uppercase tracking-widest` | — |
| Timestamps / IDs | IBM Plex Mono | `text-[10px]–text-xs` | `font-bold` | `font-mono` |
| Stat Numbers | IBM Plex Mono | `text-4xl` | `font-black` | `font-mono` |

---

## Layout & Spacing

- **Base unit:** `8px` — all spacing is a multiple of 8.
- **App Shell:** Full-viewport flex layout (`flex h-screen overflow-hidden`).
- **Sidebar:** 330px expanded / 70px collapsed, `bg-[#08080a] border-r border-zinc-900`.
- **Content Area:** Flex-1, overflow-hidden, padded internally by each module.
- **Module Content Padding:** `p-6` or `p-8` on glass-card containers.
- **Grid:** 12-column responsive. Stat tiles use `grid-cols-1 sm:grid-cols-2 xl:grid-cols-4`.

---

## Component Library

### `.glass-card`

The primary surface container used throughout all modules.

```css
background: rgba(18, 18, 22, 0.85);
border: 1px solid rgba(63, 63, 70, 0.4);
border-radius: 12px;
box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
```

**Variant: `.glass-card-glow`** — Use sparingly for high-priority alerts or active state cards.
```css
border: 1px solid var(--cem-gold);
box-shadow: 0 0 15px var(--cem-gold-glow);
```

### `.eoc-button` (Secondary)

Standard action button — zinc background, zinc border.
```css
px-4 py-2 | bg-zinc-900 border border-zinc-700 | text-zinc-100 rounded-lg
font-bold uppercase tracking-wide | hover:border-zinc-500 hover:bg-zinc-800
active:scale-95 transition-all
```

### `.eoc-button-primary` (Primary CTA)

Primary call-to-action — uses brand gold as background.
```css
px-4 py-2 | background: var(--cem-gold) | text-black
font-extrabold uppercase tracking-wide | rounded-lg
hover: background: var(--cem-gold-dim) | active:scale-95 transition-all
```

### `.eoc-input` (Form Input)

Standard text input for all forms.
```css
bg-zinc-950 border border-zinc-800 | text-zinc-100 rounded-lg p-3
font-mono (IBM Plex Mono) | focus: border-color: var(--cem-gold)
placeholder: text-zinc-600
```

### Stat Tiles (Dashboard)

4-column grid. Each tile:
- `glass-card p-5` container
- `text-[10px] text-zinc-400 font-extrabold uppercase tracking-widest` label
- `text-4xl font-black font-mono` number in semantic color
- `w-12 h-12 rounded-xl` icon container with tinted background

### Status Chips

```
ACTIVE: bg-green-950 text-green-400 border border-green-800
STANDBY: bg-[rgba(224,169,5,0.1)] text-[#e0a905] border border-[rgba(224,169,5,0.3)]
CRITICAL: bg-red-950 text-red-400 border border-red-800
```

### Login & Logout Screens

- Background: `bg-[#050505]`
- Card: `bg-[#0c0c0e] border-2 border-zinc-800 rounded-lg`
- Input focus: `border-color: var(--cem-gold)` (via inline onFocus/onBlur)
- CTA button: `border-2 style={{ borderColor: var(--cem-gold), boxShadow: '2px 2px 0px var(--cem-gold)' }}`
- Icon accents: `style={{ color: 'var(--cem-gold)' }}`

---

## Navigation Shell

### Sidebar (File Tree)

- **Width:** 330px expanded, 70px collapsed icon rail
- **Background:** `bg-[#08080a] border-r border-zinc-900`
- **Active module indicator:** Gold right border + gold text
  ```
  bg-[rgba(224,169,5,0.08)] text-[#e0a905]
  border-r-[2px] border-[#e0a905]/60
  ```
- **Folder icons:** `text-amber-500/60` inactive → `text-amber-500` hover
- **Tree connectors:** `bg-zinc-700/40` (subtle, 1px vertical/horizontal lines)

### Top Header Bar

- Background: `bg-[#0c0c0e] border-b border-zinc-900`
- Branding label: `font-mono font-black tracking-widest` + `color: var(--cem-gold)`
- System clock: `text-amber-500 font-black` (warning amber — operational urgency)
- Log Out button: `bg-[#8b0000]` (dark red — destructive action)

---

## Scrollbars

All scrollable containers should use the `.custom-scroll` class:

```css
scrollbar width: 6px
thumb: #3f3f46 → hover: #52525b
track: transparent
```

---

## Animations & Transitions

| Element | Animation | Class/Style |
|---|---|---|
| Module transitions | Fade + slide | `framer-motion: opacity 0→1, y 15→0` |
| Waypoint markers | Slow rotation | `.waypoint-rotate` (12s linear infinite) |
| Active waypoint drop | Scale + glow | `.waypoint-drop-active` |
| Status dot (live) | Pulse | `animate-pulse bg-green-500` |
| Settings gear | Slow spin | Only when admin mode is active |
| Button press | Scale down | `active:scale-95` |

---

## Elevation System

Depth is communicated through **borders and tonal background layers**, not soft box shadows.

| Level | Treatment |
|---|---|
| App background | `#09090b` — deepest surface |
| Card / Panel | `rgba(18,18,22,0.85)` + `1px zinc-800/40 border` |
| Elevated modal / drawer | `#0c0c0e` + `2px zinc-800 border` |
| Active/Selected | `rgba(224,169,5,0.08)` background tint + gold border |
| Critical Alert | `rgba(220,38,38,0.1)` background + red border |

---

## Accessibility Requirements

- All interactive elements must have meaningful `aria-label` attributes.
- Color-only status indicators must include a text or icon companion.
- Minimum font size: `text-[9px]` (used for tiny labels only) — avoid at body text sizes.
- Focus states: all inputs and buttons must have visible focus rings using `focus:outline-none` paired with `focus:border-color: var(--cem-gold)` (not removing focus visibility entirely).

---

## Do / Don't Reference

| ✅ DO | ❌ DON'T |
|---|---|
| Use `var(--cem-gold)` for all brand gold | Use `#ffd000`, `#d4af37`, `amber-500` as brand gold |
| Use Atkinson Hyperlegible for h1–h4 | Use Arial or override fonts globally with `!important` |
| Use IBM Plex Mono for all timestamps and IDs | Use `font-sans` for machine-readable data |
| Default stat counters to `0` | Default stats to fabricated numbers (3, 12, etc.) |
| Use `var(--cem-gold)` for active sidebar indicator | Use `text-[#ffd000]` inline |
| Build new modules in dark mode | Introduce light-mode components or white backgrounds |
| Keep component files under 250 lines | Build monolithic 1000+ line modules |