---
# Generated in workbench from libraries/design-system/design-md.source.md. Edit it there and run npm run design-md.
version: alpha
name: "Workbench design system"
description: "Dark-first tokens, base styles, layout primitives and components for my web projects. The default look is a warm amber-gold accent on a true-black page."
colors:
  surface-1: "#000000"
  surface-2: "#0b0a09"
  surface-3: "#14110d"
  surface-4: "#1d1811"
  surface-5: "#262016"
  text: "#f4efe6"
  text-muted: "#b8ada0"
  text-faint: "#8f8578"
  border: "#322b22"
  border-strong: "#3a3226"
  border-soft: "#1c1813"
  line: "#ffffff0f"
  control-border: "#72634b"
  accent: "#dea648"
  accent-strong: "#eaba62"
  accent-soft: "#dea64829"
  accent-ghost: "#dea64814"
  accent-solid: "#dea648"
  accent-solid-strong: "#eaba62"
  on-accent: "#241704"
  secondary: "#a08f78"
  secondary-soft: "#a08f7824"
  success: "#7d9e8a"
  warning: "#a79a74"
  danger: "#a1837f"
  info: "#7f92a3"
  success-soft: "#7d9e8a26"
  warning-soft: "#a79a7429"
  danger-soft: "#a1837f29"
  danger-text: "#d3c4bd"
  info-soft: "#7f92a329"
  focus-ring: "#eaba6261"
  selection: "#dea64838"
  page-bg: "#000000"
  panel-bg: "#0b0a09"
  card-bg: "#14110d"
  elevated-bg: "#1d1811"
  interactive-bg: "#1d1811"
  button-base: "#14110d"
  button-bg: "#221d16"
  button-bg-hover: "#302a20"
  button-edge: "#3b3327"
  surface-0: "#000000"
typography:
  display:
    fontFamily: '"Sora", "Figtree", sans-serif'
    fontWeight: 600
    fontSize: "clamp(2.5rem, 1.75rem + 3vw, 3.75rem)"
    lineHeight: 1.25
    letterSpacing: "-0.03em"
  heading:
    fontFamily: '"Sora", "Figtree", sans-serif'
    fontWeight: 600
    fontSize: "clamp(1.5rem, 1.25rem + 1vw, 1.75rem)"
    lineHeight: 1.25
    letterSpacing: "-0.03em"
  title:
    fontFamily: '"Sora", "Figtree", sans-serif'
    fontWeight: 600
    fontSize: "1.25rem"
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  body:
    fontFamily: '"Figtree", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif'
    fontSize: "1rem"
    lineHeight: 1.6
  label:
    fontFamily: '"Figtree", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif'
    fontWeight: 600
    fontSize: "0.875rem"
rounded:
  radius-xs: "0.25rem"
  radius-sm: "0.375rem"
  radius-md: "0.5rem"
  radius-lg: "0.75rem"
  radius-xl: "1rem"
  radius-pill: "999px"
spacing:
  space-1: "0.25rem"
  space-2: "0.5rem"
  space-3: "0.75rem"
  space-4: "1rem"
  space-5: "1.5rem"
  space-6: "2rem"
  space-7: "3rem"
  space-8: "4rem"
  space-9: "5rem"
  section-space: "clamp(3rem, 2rem + 4vw, 5rem)"
  container-padding: "clamp(1rem, 0.75rem + 1vw, 1.5rem)"
  content-width: "72rem"
  reading-width: "42rem"
  control-height: "2.75rem"
  button-height: "2.25rem"
motion:
  ease-standard: "cubic-bezier(0.2, 0.8, 0.2, 1)"
  ease-emphasis: "cubic-bezier(0.16, 1, 0.3, 1)"
  duration-fast: "120ms"
  duration-base: "180ms"
  duration-slow: "260ms"
---

## Overview

Write `var(--name)` in code, never the hex values below. The values are here so you can reason about contrast and mood.

A calm, reusable standard for static sites, MVC apps, dashboards and small games. The default identity is a warm amber-gold accent on a true-black page with warm near-black surfaces. It renders when `<html>` has no `data-palette`, or has `data-palette="default"`.

Design language:

- True-black dark mode with clear but restrained surface separation.
- A damped accent, never a bright highlight color.
- Simple geometry, medium rounding, low-noise shadows.
- Subtle interaction, no playful hover motion.
- Accessible and responsive by default.

Themes: dark is the default, and `data-theme="light"` on `<html>` switches to light. `body.light` is a legacy alias for the light theme, so don't write it in new code. A palette (`data-palette`) changes the colors and sometimes the display face. A type skin (`data-typeskin`) changes only the type and combines with any palette.

Layer order, from foundation to project:

1. Tokens
2. Base
3. Primitives
4. Components
5. Compositions
6. Project-specific UI

Growth rule: add a reusable component or composition only when at least two real projects need it.

This file follows Google's DESIGN.md format (`alpha`) with two departures:

1. Fluid sizes (`--text-2xl` to `--text-4xl`, `--section-space`, `--container-padding`) keep their `clamp()` strings, because the format's dimension type takes only a number and a unit.
2. Themes and palettes live in the tables below, not in the YAML front matter. The front matter holds the default identity in dark.

## Colors

Paint with the role, not the surface step. A card is `var(--card-bg)`, never `var(--surface-3)`, because the step behind a role changes between themes:

| Role | Dark | Light |
|---|---|---|
| `--page-bg` | `--surface-1` `#000000` | `--surface-1` `#f7f8f9` |
| `--panel-bg` | `--surface-2` `#0b0a09` | `--surface-2` `#ffffff` |
| `--card-bg` | `--surface-3` `#14110d` | `--surface-2` `#ffffff` |
| `--elevated-bg` | `--surface-4` `#1d1811` | `--surface-3` `#f1f3f5` |
| `--interactive-bg` | `--surface-4` `#1d1811` | `--surface-4` `#e9ecef` |

Text: `--text` for headings, labels and strong copy, `--text-muted` for body copy and for metadata lines such as timestamps and bylines. `--text-faint` is for placeholders, form help text (`.help`), the base styles' `<small>` and `.text-faint`, and the hero's `.eyebrow`, on the page, cards and fields, where it clears 4.5:1. `--text-faint` never sits on raised surfaces such as `--elevated-bg`, where it falls under 4.5:1 in some palettes. Hover cards (`.card-hover`, `.panel-hover`) turn `--elevated-bg` on hover, so they count as raised surfaces. Inside `.toast` and a hovered card, the components already turn `<small>` and `.text-faint` to `--text-muted`. Anything else faint on a raised surface takes `--text-muted` too.

Accent:

- `--accent` is for UI parts: borders, indicators, icons and the active nav marker, which need 3:1. It is never body or link text, because it falls under 4.5:1 on the page in some palettes and themes.
- Links and any text in the accent color use `--accent-strong`.
- Links take their underline from `--link-decoration`, `none` by default. Links inside `nav` or `footer`, and link components (`.btn`, `.skip-link`, anything with a `role`), are skipped and style their own decoration. A palette whose accent has no hue, like `graphite`, sets it to `underline` so a link never relies on lightness alone (SC 1.4.1).
- The solid primary button fills with `--accent-solid`, hovers to `--accent-solid-strong` and writes its label in `--on-accent`.
- `--accent-soft` and `--accent-ghost` are washes for active and hover fills.
- Use the accent for the primary action, the active nav state, focus and selection, and progress emphasis.
- Don't use it for large page backgrounds, decorative gradients or random card fills.

Edges: `--control-border` is the edge of an interactive control (inputs, selects, ghost and icon buttons) and clears 3:1 on the page, on cards, on `--elevated-bg` and on the field fill `--surface-2`. A filled text button has the soft `--button-edge` and `--button-shadow` instead, because its label identifies it. `--border`, `--border-strong`, `--border-soft` and `--line` are decorative and never carry a control on their own.

Palettes: set `data-palette` on `<html>`. Each row is the resolved value in that palette and theme:

| data-palette | Theme | `--page-bg` | `--card-bg` | `--text` | `--text-muted` | `--accent` | `--accent-strong` | `--accent-solid` | `--on-accent` | `--control-border` | `--font-display` |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `default` | dark | `#000000` | `#14110d` | `#f4efe6` | `#b8ada0` | `#dea648` | `#eaba62` | `#dea648` | `#241704` | `#72634b` | `"Sora", "Figtree", sans-serif` |
| `default` | light | `#f7f8f9` | `#ffffff` | `#12161b` | `#4e565f` | `#a3701a` | `#865a12` | `#8c6016` | `#ffffff` | `#82888f` | `"Sora", "Figtree", sans-serif` |
| `daily` | dark | `#0f0c09` | `#1c1813` | `#faf9f5` | `#beb9ad` | `#be5526` | `#d66633` | `#943c16` | `#ffffff` | `#7a6e5d` | `"Space Grotesk", "Figtree", sans-serif` |
| `daily` | light | `#f7f8f9` | `#ffffff` | `#12161b` | `#4e565f` | `#a8461c` | `#8c3814` | `#8c3814` | `#ffffff` | `#82888f` | `"Space Grotesk", "Figtree", sans-serif` |
| `ignite` | dark | `#0b0a0a` | `#1c1b19` | `#faf9f5` | `#beb9ad` | `#f96e22` | `#fb8d4e` | `#f96e22` | `#0a0d10` | `#7a6e5d` | `"Bricolage Grotesque", "Hanken Grotesk", sans-serif` |
| `ignite` | light | `#f7f8f9` | `#ffffff` | `#12161b` | `#4e565f` | `#c64e16` | `#a84010` | `#a84010` | `#ffffff` | `#82888f` | `"Bricolage Grotesque", "Hanken Grotesk", sans-serif` |
| `gold` | dark | `#000000` | `#11161b` | `#f4f7fa` | `#b4bdc7` | `#e3b341` | `#ecc25a` | `#e3b341` | `#0a0d10` | `#56697e` | `"Sora", "Figtree", sans-serif` |
| `gold` | light | `#f7f8f9` | `#ffffff` | `#12161b` | `#4e565f` | `#a87c1a` | `#8a6411` | `#8f6916` | `#ffffff` | `#82888f` | `"Sora", "Figtree", sans-serif` |
| `wend` | dark | `#0d1117` | `#1b2330` | `#f4f7fa` | `#b4bdc7` | `#10b5c2` | `#34c6d2` | `#10b5c2` | `#0a0d10` | `#5c759d` | `"Sora", "Figtree", sans-serif` |
| `wend` | light | `#f7f8f9` | `#ffffff` | `#12161b` | `#4e565f` | `#0e8e99` | `#0a6e78` | `#0c7982` | `#ffffff` | `#82888f` | `"Sora", "Figtree", sans-serif` |
| `kenaz` | dark | `#000000` | `#11161b` | `#f4f7fa` | `#b4bdc7` | `#7c9ab3` | `#90adc5` | `#7c9ab3` | `#0a0d10` | `#56697e` | `"Sora", "Figtree", sans-serif` |
| `kenaz` | light | `#f7f8f9` | `#ffffff` | `#12161b` | `#4e565f` | `#5f7890` | `#526a81` | `#526a81` | `#ffffff` | `#82888f` | `"Sora", "Figtree", sans-serif` |
| `tidsro` | dark | `#0a0a0a` | `#1e1e1e` | `#f4f1ec` | `#b0a9a0` | `#e3b341` | `#f0c55c` | `#e3b341` | `#0a0d10` | `#78726b` | `"Sora", "Figtree", sans-serif` |
| `tidsro` | light | `#f7f8f9` | `#ffffff` | `#12161b` | `#4e565f` | `#8a6718` | `#6f520e` | `#6f520e` | `#ffffff` | `#82888f` | `"Sora", "Figtree", sans-serif` |
| `hugin` | dark | `#080909` | `#15181a` | `#fbf7ef` | `#c7c7be` | `#d66a30` | `#e88040` | `#a34014` | `#ffffff` | `#616d76` | `"Space Grotesk", "Figtree", sans-serif` |
| `hugin` | light | `#f7f8f9` | `#ffffff` | `#12161b` | `#4e565f` | `#9e3e16` | `#843210` | `#843210` | `#ffffff` | `#82888f` | `"Space Grotesk", "Figtree", sans-serif` |
| `classic` | dark | `#000000` | `#11161b` | `#f4f7fa` | `#b4bdc7` | `#7c9ab3` | `#90adc5` | `#7c9ab3` | `#0a0d10` | `#56697e` | `"Sora", "Figtree", sans-serif` |
| `classic` | light | `#f7f8f9` | `#ffffff` | `#12161b` | `#4e565f` | `#5f7890` | `#526a81` | `#526a81` | `#ffffff` | `#82888f` | `"Sora", "Figtree", sans-serif` |
| `graphite` | dark | `#000000` | `#131313` | `#f5f5f5` | `#b3b3b3` | `#d4d4d4` | `#e5e5e5` | `#d4d4d4` | `#0b0b0b` | `#6b6b6b` | `"Sora", "Figtree", sans-serif` |
| `graphite` | light | `#f7f8f9` | `#ffffff` | `#12161b` | `#4e565f` | `#525252` | `#404040` | `#525252` | `#ffffff` | `#82888f` | `"Sora", "Figtree", sans-serif` |

Some palettes and skins also style elements directly:

- **daily:** `[data-palette="daily"] h1`, `[data-palette="daily"] h2`, `[data-palette="daily"] h3`, `[data-palette="daily"] h4` sets `font-family: var(--font-display)`.
- **ignite:** `[data-palette="ignite"] h1`, `[data-palette="ignite"] h2`, `[data-palette="ignite"] h3`, `[data-palette="ignite"] h4` sets `font-family: var(--font-display)`, `letter-spacing: -0.03em`.
- **ignite:** `[data-palette="ignite"] .stat-value` sets `font-family: var(--font-display)`, `font-size: var(--text-4xl)`, `letter-spacing: -0.02em`.
- **hugin:** `[data-palette="hugin"] h1`, `[data-palette="hugin"] h2`, `[data-palette="hugin"] h3`, `[data-palette="hugin"] h4` sets `font-family: var(--font-display)`.
- **hugin:** `[data-palette="hugin"] th`, `[data-palette="hugin"] strong`, `[data-palette="hugin"] b` sets `font-weight: 600`.
- **classic:** `[data-palette="classic"] h1`, `[data-palette="classic"] h2`, `[data-palette="classic"] h3`, `[data-palette="classic"] h4` sets `font-family: var(--font-display)`.
- **fraunces:** `[data-typeskin="fraunces"] h3`, `[data-typeskin="fraunces"] h4` sets `font-family: var(--font-sans)`, `font-weight: 600`, `letter-spacing: -0.02em`.
- **instrument:** `[data-typeskin="instrument"] h3`, `[data-typeskin="instrument"] h4` sets `font-family: var(--font-sans)`, `font-weight: 600`, `letter-spacing: -0.02em`.

## Typography

| Token | Value |
|---|---|
| `--font-sans` | `"Figtree", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif` |
| `--font-mono` | `"SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace` |
| `--font-serif` | `"Palatino Linotype", Palatino, "Book Antiqua", Optima, Georgia, serif` |
| `--font-display` | `"Sora", "Figtree", sans-serif` |
| `--weight-display` | `600` |
| `--weight-label` | `600` |
| `--tracking-display` | `-0.03em` |
| `--tracking-heading` | `-0.02em` |
| `--text-xs` | `0.75rem` |
| `--text-sm` | `0.875rem` |
| `--text-md` | `1rem` |
| `--text-lg` | `1.125rem` |
| `--text-xl` | `1.25rem` |
| `--text-2xl` | `clamp(1.5rem, 1.25rem + 1vw, 1.75rem)` |
| `--text-3xl` | `clamp(2rem, 1.5rem + 2vw, 2.75rem)` |
| `--text-4xl` | `clamp(2.5rem, 1.75rem + 3vw, 3.75rem)` |
| `--leading-tight` | `1.1` |
| `--leading-snug` | `1.25` |
| `--leading-normal` | `1.6` |

| Role | fontFamily | fontWeight | fontSize | lineHeight | letterSpacing |
|---|---|---|---|---|---|
| display | `"Sora", "Figtree", sans-serif` (`--font-display`) | `600` (`--weight-display`) | `clamp(2.5rem, 1.75rem + 3vw, 3.75rem)` (`--text-4xl`) | `1.25` (`--leading-snug`) | `-0.03em` (`--tracking-display`) |
| heading | `"Sora", "Figtree", sans-serif` (`--font-display`) | `600` (`--weight-display`) | `clamp(1.5rem, 1.25rem + 1vw, 1.75rem)` (`--text-2xl`) | `1.25` (`--leading-snug`) | `-0.03em` (`--tracking-display`) |
| title | `"Sora", "Figtree", sans-serif` (`--font-display`) | `600` (`--weight-display`) | `1.25rem` (`--text-xl`) | `1.25` (`--leading-snug`) | `-0.02em` (`--tracking-heading`) |
| body | `"Figtree", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif` (`--font-sans`) | not set | `1rem` (`--text-md`) | `1.6` (`--leading-normal`) | not set |
| label | `"Figtree", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif` (`--font-sans`) | `600` (`--weight-label`) | `0.875rem` (`--text-sm`) | not set | not set |

Headings use `--font-display` and body text uses `--font-sans`. Code uses `--font-mono`. The page title (`h1`) is `--text-4xl`, a section title (`h2`) `--text-2xl`, a card title (`h3`) `--text-xl`, body `--text-md`, labels `--text-sm` with `--weight-label`, and help text `--text-sm` at the body weight.

Type skins: set `data-typeskin` on `<html>`.

| data-typeskin | `--font-display` | `--weight-display` | `--tracking-display` | `--tracking-heading` |
|---|---|---|---|---|
| `fraunces` | `"Fraunces", "Palatino Linotype", Georgia, serif` | `600` | `-0.01em` | `0em` |
| `instrument` | `"Instrument Serif", Georgia, serif` | `400` | `0em` | `0em` |
| `nordic` | `"Schibsted Grotesk", "Atkinson Hyperlegible Next", sans-serif` | `700` | `-0.025em` | `-0.015em` |

Skins combine with any palette.

## Layout

Space with the scale, never raw lengths. Every control is at least `--control-height` tall to hit, and it grows with zoomed text. With a mouse, a text button is drawn at `--button-height`.

| Token | Value |
|---|---|
| `--space-1` | `0.25rem` |
| `--space-2` | `0.5rem` |
| `--space-3` | `0.75rem` |
| `--space-4` | `1rem` |
| `--space-5` | `1.5rem` |
| `--space-6` | `2rem` |
| `--space-7` | `3rem` |
| `--space-8` | `4rem` |
| `--space-9` | `5rem` |
| `--section-space` | `clamp(3rem, 2rem + 4vw, 5rem)` |
| `--container-padding` | `clamp(1rem, 0.75rem + 1vw, 1.5rem)` |
| `--content-width` | `72rem` |
| `--reading-width` | `42rem` |
| `--control-height` | `2.75rem` |
| `--button-height` | `2.25rem` |

Reach for a layout primitive before hand-rolling a row. `.stack`, `.cluster`, `.switcher`, `.card-grid`, `.row-list`, `.control-row`, `.split`, `.sidebar-layout`, `.center` and `.container` live in `primitives/`. They read `--grid-gap`, `--card-min`, `--card-slots` and `--switcher-threshold`. `.container` caps content at `--content-width`, `.container-reading` at `--reading-width`, and `.section` spaces sections with `--section-space`.

## Elevation & Depth

Separate layers with surface steps and borders first. Shadows only suggest elevation, and the light theme has its own lighter set.

| Token | Dark | Light |
|---|---|---|
| `--shadow-xs` | `0 1px 2px rgba(0, 0, 0, 0.16)` | `0 1px 2px rgba(18, 22, 27, 0.06)` |
| `--shadow-sm` | `0 8px 24px rgba(0, 0, 0, 0.18)` | `0 6px 16px rgba(18, 22, 27, 0.08)` |
| `--shadow-md` | `0 16px 40px rgba(0, 0, 0, 0.24)` | `0 12px 32px rgba(18, 22, 27, 0.12)` |
| `--shadow-focus` | `0 0 0 4px rgb(234 186 98 / 38%)` | `0 0 0 4px rgb(163 112 26 / 28%)` |

`--shadow-focus` is a halo beside the outline ring, never the only focus indicator. See Do's and Don'ts.

| Token | Value |
|---|---|
| `--z-base` | `1` |
| `--z-dropdown` | `10` |
| `--z-sticky` | `20` |
| `--z-modal` | `30` |
| `--z-toast` | `40` |

## Shapes

Badges and chips use `--radius-xs`. Buttons and inputs use `--radius-sm`, except rows inside a padded list (picker rows), which follow the nested-radius rule under Components > Cards. Cards, tables and alerts use `--radius-md`. Modals use `--radius-lg`. Hero surfaces use `--radius-xl`, and pills use `--radius-pill`.

| Token | Value |
|---|---|
| `--radius-xs` | `0.25rem` |
| `--radius-sm` | `0.375rem` |
| `--radius-md` | `0.5rem` |
| `--radius-lg` | `0.75rem` |
| `--radius-xl` | `1rem` |
| `--radius-pill` | `999px` |

## Motion

The default is `--duration-base` with `--ease-standard`. Hover feedback changes the border, background or shadow. Buttons only get a tiny press scale. Reduced motion is supported: under `prefers-reduced-motion: reduce` the base styles cut every animation and transition to zero.

| Token | Value |
|---|---|
| `--ease-standard` | `cubic-bezier(0.2, 0.8, 0.2, 1)` |
| `--ease-emphasis` | `cubic-bezier(0.16, 1, 0.3, 1)` |
| `--duration-fast` | `120ms` |
| `--duration-base` | `180ms` |
| `--duration-slow` | `260ms` |

## Components

Every component has the same five-line block, so a review can check it line by line:

- **Do / Don't:** how to use it and the misuse I keep seeing.
- **WCAG:** the success criteria it must pass, by number.
- **States:** every state that needs a look, and a contrast check, before it ships.
- **Ratio:** the contrast it needs. Text 4.5:1 (1.4.3), large text and UI parts such as borders, rings and icons 3:1 (1.4.11). A disabled control is exempt, but it still reads as disabled.

Token hygiene (no raw colors, logical properties, `:focus-visible` rings) is checked in workbench by `node tools/check-tokens.mjs`.

### Buttons
- **Do:** primary for the one main action on a view; plain `.btn` for the rest; secondary for an alternative that needs a hint of color; ghost for low-priority actions; danger for destructive ones. A label starts with a verb. A text button beside a field or an icon button goes in a `.control-row`, which makes them all 44 px. Stacked text buttons keep `--space-2` between them.
- **Don't:** use a button to go to another page (that's a link), or put two primaries side by side.
- **WCAG:** 1.4.3, 1.4.11, 2.4.7 Focus Visible, 2.5.8 Target Size (house bar 44 px to hit via `--control-height`; a text button is drawn 36 px tall with a mouse, `--button-height`), 4.1.2 Name, Role, Value.
- **States:** rest, hover, active, `:focus-visible`, pressed (`aria-pressed`), disabled, forced colors.
- **Ratio:** label 4.5:1 on its fill in every state; a ghost or icon button's edge 3:1 against the page. The edge of a filled text button is soft, because its label identifies it; `prefers-contrast: more` brings the 3:1 edge back.

### Icons
- **Do:** `icon(name)` from `components/icons.js`. 20 px inside controls; 48 px for empty states, and let the stroke ramp thin it. The control carries the name (visible label, or `aria-label` on `.icon-btn`): the icon is decorative.
- **Don't:** use emoji or a hard-coded color, or mix in filled or outline icons from elsewhere, except brand marks from `brand-icons.js` (a mark is drawn the way its owner draws it).
- **WCAG:** 1.1.1 Non-text Content, 1.4.11.
- **States:** inherits the control's states; forced colors.
- **Ratio:** 3:1 for an icon that carries meaning; none for a decorative one.

### Icons or text
- **Do:** an icon where the meaning is universal (a brand mark linking to that brand; sun, monitor and moon for the theme), short text where it is not. Every icon-only control has a hidden name (`.sr-only` text) in every language the app ships, and a tooltip (`.tip`) with the same name for mouse users. This holds in headers and toolbars too, not only footers.
- **Don't:** guess at an icon for "Report an error", "About and liability", "Delete your history" or a privacy promise. A wrong guess costs the reader more than the words take. **A safety, legal or trust link is always text.**
- **WCAG:** 1.1.1, 2.4.4 Link Purpose, 2.5.3 Label in Name, 1.4.13 Content on Hover or Focus.
- **States:** rest, hover with tooltip, `:focus-visible` with tooltip, Escape hides the tooltip.
- **Ratio:** icon 3:1; tooltip text 4.5:1 on the tooltip surface.

### Cards
- **Do:** group related content. Default padding `--space-5`; content inside a `stack`; `.card-grid` for a row of cards. A rounded element inside a card or panel gets the outer radius minus the gap between them (padding plus border), never less than `--radius-xs`. Once the gap is as large as the outer radius, the two corners sit too far apart to compare, and the inner element keeps its own radius token. In a grid of image cards with no box, the row gap is twice the column gap (`row-gap: var(--space-7)` against `--space-5` columns), so each title reads as part of the image above it.
- **Don't:** make the whole card clickable with no link inside it, or use loud hover changes (keep hover calm). Don't give a nested element the same radius as its card when the gap is small: the corners drift apart and look uneven.
- **WCAG:** 1.3.1 Info and Relationships (a card title is a heading), 1.4.11 when the card edge is the only boundary.
- **States:** rest, hover (`.card-hover`), focus inside, empty.
- **Ratio:** text 4.5:1 on `--card-bg`; an edge that carries meaning 3:1.

### Cards or rows
- **Do:** pick the layout from what the user is doing on this view. Cards (`.card-grid`) when people choose by looking: photos, covers, thumbnails. Rows (`.row-list`, or a table for several columns) when they compare numbers or read names: prices, times, titles. One page can use both, such as album covers in a grid and the tracks below in rows.
- **Don't:** put values people compare in a card grid. To find the lowest price the eye zigzags from card to card, while in rows the prices share one column.
- **WCAG:** 1.3.1 (rows are a list or a table with headers), 1.3.2 Meaningful Sequence (reading order matches the visual order in either layout), 1.4.10 Reflow.
- **States:** rest, hover when a row or card is a link, empty, loading; at 320 px and at 1920 px.
- **Ratio:** text 4.5:1 on its surface; row dividers are decorative.

### Forms
- **Do:** one field group = label + control + help text, labels always visible, roomy padding. Help text is optional, not decorative. File inputs use `.file-input-hidden` + `<label class="btn file-input-label">`, and the picker reflects the chosen file (name in `.help`, or a preview): the native filename text is gone with the control. `autocomplete` on known fields.
- **Don't:** use a placeholder as the label, or hide a file input with `display: none` (it leaves the tab order).
- **WCAG:** 1.3.1, 1.3.5 Identify Input Purpose, 3.3.1 Error Identification, 3.3.2 Labels or Instructions, 2.5.8.
- **States:** empty, filled, hover, `:focus-visible`, invalid with its message, disabled, read-only.
- **Ratio:** text and label 4.5:1; the input border 3:1 against the page; an error message 4.5:1.

### Navigation
- **Do:** keep the topbar simple and the link count moderate, so items have room. Mark the current page with `aria-current="page"`.
- **Don't:** lean on a loud accent for the active link; it uses a soft active state.
- **WCAG:** 2.4.1 Bypass Blocks (skip link), 2.4.7, 2.4.11 Focus Not Obscured, 1.4.11.
- **States:** rest, hover, current page, `:focus-visible`.
- **Ratio:** link text 4.5:1; a current-page marker that isn't text 3:1.

### Tabs
- **Do:** `role="tablist"` with `role="tab"` children and `aria-selected`; page links in a router use the nav pattern with `aria-current` instead.
- **Don't:** give tabs long labels: `.tab-list` wraps rather than scroll, so a strip wider than the viewport becomes two rows. Short labels keep it on one row down to 320 px.
- **WCAG:** 2.1.1 Keyboard, 4.1.2, 1.4.11.
- **States:** rest, hover, selected, `:focus-visible`.
- **Ratio:** label 4.5:1; the selected underline 3:1 against the page.

### Tables
- **Do:** wrap in `.table-wrap` (it scrolls on a narrow screen), real `<th>` with `scope`.
- **Don't:** pack the rows dense, or add a row hover that doesn't help scanning.
- **WCAG:** 1.3.1, 1.4.10 Reflow (the wrapper scrolls, the page doesn't).
- **States:** rest, row hover if used, empty table, loading.
- **Ratio:** cell text 4.5:1; row lines are decorative.

### Alerts
- **Do:** use for meaningful feedback only, with the semantics that match it (`role="status"` for news, `role="alert"` for errors).
- **Don't:** use alerts to make a page look busy, or rely on color alone to tell info from danger.
- **WCAG:** 1.4.1 Use of Color, 4.1.3 Status Messages, 1.4.3.
- **States:** info, success, warning, danger; forced colors.
- **Ratio:** text 4.5:1 on the alert's tinted surface; the edge or icon 3:1.

## Do's and Don'ts

- Do use a spacing token wherever one exists. Don't write raw spacing in components.
- Don't put project-specific color values inside reusable components.
- Don't make headers sticky by default.
- Don't add large hover lifts or pop-out effects.
- Do keep a visible focus state on every control. Keep the base outline ring on `:focus-visible`: `--shadow-focus` is a halo beside it, never the only indicator, and never write `outline: none`. The forced-colors fallback in `base.css` depends on that outline.
- Do keep touch targets usable on a phone: at least `--control-height`.
