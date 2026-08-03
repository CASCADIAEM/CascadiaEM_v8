---
name: Cascadia Incident Command System
colors:
  surface: '#f9f9f9'
  surface-dim: '#dadada'
  surface-bright: '#f9f9f9'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f3f3f3'
  surface-container: '#eeeeee'
  surface-container-high: '#e8e8e8'
  surface-container-highest: '#e2e2e2'
  on-surface: '#1a1c1c'
  on-surface-variant: '#4c4546'
  inverse-surface: '#2f3131'
  inverse-on-surface: '#f1f1f1'
  outline: '#7e7576'
  outline-variant: '#cfc4c5'
  surface-tint: '#5e5e5e'
  primary: '#000000'
  on-primary: '#ffffff'
  primary-container: '#1b1b1b'
  on-primary-container: '#848484'
  inverse-primary: '#c6c6c6'
  secondary: '#735c00'
  on-secondary: '#ffffff'
  secondary-container: '#fed65b'
  on-secondary-container: '#745c00'
  tertiary: '#000000'
  on-tertiary: '#ffffff'
  tertiary-container: '#410000'
  on-tertiary-container: '#ea4c3a'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e2e2e2'
  primary-fixed-dim: '#c6c6c6'
  on-primary-fixed: '#1b1b1b'
  on-primary-fixed-variant: '#474747'
  secondary-fixed: '#ffe088'
  secondary-fixed-dim: '#e9c349'
  on-secondary-fixed: '#241a00'
  on-secondary-fixed-variant: '#574500'
  tertiary-fixed: '#ffdad4'
  tertiary-fixed-dim: '#ffb4a8'
  on-tertiary-fixed: '#410000'
  on-tertiary-fixed-variant: '#920703'
  background: '#f9f9f9'
  on-background: '#1a1c1c'
  surface-variant: '#e2e2e2'
typography:
  headline-xl:
    fontFamily: Atkinson Hyperlegible Next
    fontSize: 40px
    fontWeight: '800'
    lineHeight: 48px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Atkinson Hyperlegible Next
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Atkinson Hyperlegible Next
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
  headline-md:
    fontFamily: Atkinson Hyperlegible Next
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  body-lg:
    fontFamily: Hanken Grotesk
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Hanken Grotesk
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-bold:
    fontFamily: Public Sans
    fontSize: 14px
    fontWeight: '700'
    lineHeight: 20px
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Public Sans
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 8px
  container-margin: 24px
  gutter: 16px
  stack-sm: 4px
  stack-md: 12px
  stack-lg: 24px
---

## Brand & Style

This design system is built for mission-critical reliability and institutional authority. Inspired by emergency response visual language, the brand personality is **dependable, vigilant, and structured**. It prioritizes clarity and immediate information retrieval over decorative trends.

The design style is **Corporate / Modern** with a focus on high-contrast utility. It utilizes heavy strokes, clear containment, and a rigorous grid to evoke the feeling of a physical command center or a professional uniform. The aesthetic is "functional-first," ensuring that users feel a sense of stability and order during high-stress scenarios.

**Key Brand Pillars:**
- **Authority:** High-contrast color play and bold type scales.
- **Precision:** Perfect alignment and structured spacing.
- **Urgency:** Strategic use of red for status and critical actions.

## Colors

The palette is derived directly from the Cascadia Emergency Management emblem, focusing on high-visibility and symbolic gravitas.

- **Primary (Obsidian):** `#000000`. Used for typography, headers, and primary containment to ground the UI in authority.
- **Secondary (Gold):** `#d4af37`. Used for accents, borders, and highlighting active states. This color signifies expertise and institutional value.
- **Tertiary (Response Red):** `#8b0000`. A deep, serious red reserved for emergency alerts, high-priority data, and critical status indicators.
- **Neutrals:** A range of cool grays (anchored by `#f4f4f4`) are used to soften the high-contrast transitions and provide hierarchy for secondary information.

The default mode is **Light**, utilizing a stark white background with heavy black borders to maximize legibility in various lighting conditions.

## Typography

The system prioritizes maximum legibility and scan-speed. **Atkinson Hyperlegible Next** is used for headlines to ensure character differentiation in high-stress environments. **Hanken Grotesk** provides a clean, contemporary feel for body text, while **Public Sans** is utilized for technical UI labels.

- **Headlines:** Set in heavy weights of Atkinson Hyperlegible Next with tight tracking to mimic the bold, impactful text found on emergency vehicles and uniforms.
- **Labels:** Set in Public Sans with uppercase treatment for primary labels to increase visibility and command attention.
- **Hierarchy:** Use strong weight contrasts (e.g., Bold vs. Regular) rather than large size differences to maintain a compact, information-dense layout.

## Layout & Spacing

This design system uses a **Fixed Grid** philosophy to ensure predictability. On desktop, content is contained within a 1280px max-width 12-column grid.

- **Rhythm:** An 8px base unit drives all spacing. 
- **Density:** High density is preferred for data-heavy dashboards, while instructional content uses more generous vertical stacking (`stack-lg`).
- **Responsive Behavior:** 
    - **Desktop:** 12 columns, 24px margins.
    - **Tablet:** 8 columns, 16px margins.
    - **Mobile:** 4 columns, 16px margins; headlines scale down to ensure no text wrapping in critical alerts.

## Elevation & Depth

Elevation is primarily communicated through **Bold Borders** and **Tonal Layers** rather than soft shadows. This creates a "flat but layered" look that feels more like a physical dashboard.

- **Borders:** Use 2px solid primary (black) or secondary (gold) borders to define surface boundaries.
- **Tonal Layers:** High-priority containers use a light gray background (`#f4f4f4`) with a gold left-border accent.
- **Interactions:** Buttons and active cards do not float; they "press" into the surface. Shadows, if used, are hard-edged and offset by 2px/4px to mimic a physical cut-out or relief.

## Shapes

The shape language is **Rounded (Level 2)**. This iteration moves away from subtle edges toward more distinct, approachable containers that help soften the high-contrast "Command Center" aesthetic.

- **Standard Elements:** 8px (0.5rem) radius (Buttons, Inputs, Cards) provides a contemporary, systematic look.
- **Large Elements:** Components like large cards or modals utilize a 16px (1rem) radius.
- **Circular Elements:** Reserved specifically for status indicators, avatars, and icons to create a visual link back to the brand emblem.

## Components

- **Buttons:** Primary buttons are solid black with white text and a 2px gold bottom border. Secondary buttons use a gold outline with black text. All follow the 8px corner radius.
- **Input Fields:** 2px solid black borders with 8px rounding. On focus, the border transitions to gold. Labels are always positioned above the input in `label-bold` style.
- **Status Chips:** Highly saturated backgrounds (Red for Danger, Gold for Warning, Black for Neutral) with high-contrast text.
- **Cards:** Cards use a 1px gray border and 8px rounding, with a 4px gold top-accent bar for "Institutional" content or a 4px red top-accent bar for "Emergency" content.
- **Data Tables:** Rigid structure with 1px gray dividers. Header rows are solid black with white `label-bold` text.
- **Alert Banners:** Full-width containers using the Response Red (`#8b0000`) background with centered white headline text for maximum impact.