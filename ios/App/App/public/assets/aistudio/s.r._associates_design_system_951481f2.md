---
name: "S.R. Associates — Geospatial Precision"
description: "Dark-navy geospatial engineering design system for the S.R. Associates 3D Interactive Gallery, pairing glassmorphic depth with electric blue and cyan telemetry accents."
---

## Overview

S.R. Associates Land Surveyors requires a gallery experience that communicates engineering precision, modern geospatial technology, and field-proven trust. Rather than a conventional construction template, the visual language draws from aerospace telemetry, 3D CAD viewports, and high-altitude LiDAR terrain mapping.

- **Brand Personality:** Authoritative, technologically advanced, and meticulous.
- **Target Audience:** Civil engineers, urban planners, infrastructure developers, and institutional landowners evaluating surveying capability.
- **Design Style:** Dark-mode **Glassmorphism** layered over deep navy surfaces, punctuated by **metallic silver** hardware accents, **electric blue** interactive focal points, and **cyan** coordinate-grid highlights.

## Colors

The palette anchors on a deep maritime navy ground (`#07111F`) and elevated slate-navy containers (`#0C1B2D`) to eliminate glare and let 3D equipment renders, topographic contour lines, and fieldwork photography command attention.

- **Navy Ground & Surface (`navy-ground`, `navy-surface`):** Deep `#07111F` and `#0C1B2D` layers establish spatial depth without pure black halation.
- **Electric Blue & Cyan (`accent-blue`, `cyan-glow`):** `#168BFF` drives primary interactive states and telemetry rings; `#36D9F5` illuminates contour lines, coordinate grids, and active specification hotspots.
- **Metallic Silver (`metallic-silver`):** `#C7D1DE` frames precision hardware platforms, hairlines, and technical dividers.
- **Typography Tones (`on-surface`, `on-surface-variant`):** Crisp `#F5F8FC` for primary headings and `#A5B4C5` for technical descriptions and metadata.

```yaml
colors:
  navy-ground: "#07111F"
  navy-surface: "#0C1B2D"
  accent-blue: "#168BFF"
  cyan-glow: "#36D9F5"
  metallic-silver: "#C7D1DE"
  primary: "#A7C8FF"
  on-primary: "#003061"
  primary-container: "#3291FF"
  on-primary-container: "#001B3C"
  secondary: "#36D9F5"
  on-secondary: "#00363F"
  secondary-container: "#004E5A"
  on-secondary-container: "#A4EEFF"
  tertiary: "#C7D1DE"
  on-tertiary: "#151C27"
  background: "#07111F"
  on-background: "#F5F8FC"
  surface: "#07111F"
  surface-dim: "#050E1C"
  surface-bright: "#1B2D44"
  surface-container-lowest: "#050E1C"
  surface-container-low: "#0A1728"
  surface-container: "#0C1B2D"
  surface-container-high: "#13263E"
  surface-container-highest: "#1C3350"
  on-surface: "#F5F8FC"
  surface-variant: "#1B2D44"
  on-surface-variant: "#A5B4C5"
  outline: "#556880"
  outline-variant: "#243952"
  error: "#FFB4AB"
  on-error: "#690005"
  success: "#36D9A5"
  on-success: "#003828"
```

## Typography

A three-family technical system balances geometric authority with clean legibility and tabular coordinate precision:

- **Space Grotesk** (`headline`) brings architectural geometry and sharp character to hero statements and section headings.
- **Ubuntu** (`body`) provides approachable, high-legibility humanist proportions for equipment descriptions, project summaries, and navigation.
- **Space Mono** (`mono`) renders geospatial coordinates, elevation readouts, hotspot indices, and filter counts with strict tabular alignment.

```yaml
typography:
  display-lg:
    fontFamily: "Space Grotesk"
    fontSize: 56px
    fontWeight: 700
    lineHeight: 62px
    letterSpacing: -1px
  display-lg-mobile:
    fontFamily: "Space Grotesk"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Space Grotesk"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  headline-lg-mobile:
    fontFamily: "Space Grotesk"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Space Grotesk"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Space Grotesk"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Ubuntu"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Ubuntu"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 23px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Ubuntu"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Space Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.6px
  mono-sm:
    fontFamily: "Space Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.4px
```

## Layout & Spacing

The gallery uses a **12-column Fluid-to-Max-Width Grid** (`max-w-7xl`, 1280px) on desktop with generous vertical section breathing room, collapsing cleanly to a **2-column** adaptive grid on tablet and a **1-column** stack with zero horizontal overflow on mobile (`390px`). All spacing adheres to a strict `4px` / `8px` geometric scale.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section-sm: 48px
  section-lg: 80px
  page-margin: 24px
```

## Elevation & Depth

Depth is communicated through **tonal navy stepping** (`surface` → `surface-container` → `surface-container-high`), **controlled glassmorphism** (`backdrop-blur-md` over translucent `surface-container` panels with subtle `outline-variant` hairlines), and **ambient directional lighting** tinted in deep navy and soft cyan. Avoid heavy drop shadows or excessive neon bloom; let crisp 1px metallic-silver/outline borders and subtle top-edge specular highlights separate planes.

## Shapes

Precision engineering favors disciplined, medium-sharp corner radii: cards and equipment platforms use `16px` (`lg`), interactive buttons and filter pills use `8px` (`DEFAULT`) or `9999px` (`full`) for compact telemetry tags, and inner nested media frames step down to `12px` (`md`).

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is calibrated to feel like precision optical instrumentation—smooth, damped, and purposeful. Hovering equipment cards applies subtle 3D perspective tilt (`transform` only); scroll-triggered reveals decelerate cleanly; interactive hotspots pulse gently only when active. All animations honor `@media (prefers-reduced-motion: reduce)` by disabling transforms and transitions.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  card-tilt:
    duration: 280ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  surface-enter:
    duration: 420ms
    delay: 0ms
    timingFunction: cubic-bezier(0.16, 1, 0.3, 1)
  lightbox-open:
    duration: 260ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone of Voice:** Technical, factual, and assured. State capabilities and equipment roles directly without marketing hyperbole or generic buzzwords.
- **Capitalisation:** Title Case for primary section headings and navigation items; Sentence case for descriptions, hotspot notes, and metadata.
- **Terminology:** Use exact surveying terminology (*Total Station*, *GNSS / RTK Receiver*, *Digital Terrain Model*, *Contour Mapping*, *Parcel Boundary*). Never invent unverified technical specifications or fabricate completed project measurements—mark portfolio templates clearly as design placeholders when company records are not provided.
- **Button Labels:** Action-oriented verb phrases (*Explore Our Gallery*, *Discover Our Equipment*, *Explore Equipment*, *View Details*, *View Project Details*).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
