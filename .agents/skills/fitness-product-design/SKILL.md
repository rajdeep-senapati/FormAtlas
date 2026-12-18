---
name: fitness-product-design
description: FormAtlas Liquid Glass design system, premium dark aesthetic, adaptive glass surfaces, typography, colour palette, accessibility, responsive layouts, animation principles, and performance requirements.
---

# FormAtlas Product Design System (Liquid Glass)

## 1. Design Philosophy
FormAtlas uses an Apple-inspired **Liquid Glass** aesthetic tailored for a science-backed performance platform:
- **Deep Graphite & Near-Black Canvas**: `#07080a` base canvas, `#0d1015` elevated surfaces.
- **Restrained Ambient Lighting**: Primarily lime-green (`#a3e635`) for readiness, active states, and primary CTAs; restrained electric blue (`#38bdf8`) for telemetry/recovery; subtle violet (`#a78bfa`) for neural/sleep/deep-focus accents.
- **No Neon Clutter**: Glows and reflections must remain soft, directional, and low-opacity. Never use harsh neon borders or saturated full-card fills.

## 2. Adaptive Glass Surfaces
Use the right glass tier for each UI role:
- **Subtle Frosted Glass (`glass-subtle`)**: Information cards, metric tiles, and data lists. Low blur (`backdrop-blur-md`), `rgba(17, 20, 26, 0.68)` fill, `1px` luminous top/outer border (`rgba(255, 255, 255, 0.08)`).
- **Liquid Glass (`glass-liquid`)**: Desktop floating sidebar, mobile floating bottom navigation, and primary control bars. Stronger blur (`backdrop-blur-xl`), `rgba(20, 24, 31, 0.78)` fill, crisp specular top highlight (`inset 0 1px 0 rgba(255, 255, 255, 0.14)`).
- **Hero / Stage Glass (`glass-hero`)**: Hero welcome banner and the central Anatomy Stage. Layered depth, subtle radial ambient light, and selective edge reflections.

## 3. Typography & Hierarchy
- **Primary UI**: `Geist` (`--font-geist-sans`) with tight tracking on headings (`tracking-tight`).
- **Telemetry & Metrics**: `Geist Mono` (`--font-geist-mono`) with `tabular-nums` for all numbers, durations, weights, and percentages.

## 4. Responsive & Touch Standards
- **Breakpoints**: Support `320px`, `360px`, `393px`, `430px` mobile, tablet (`sm:`/`md:`), and desktop (`lg:`/`xl:`).
- **Zero Horizontal Overflow**: Root containers use `overflow-x-hidden`; flex/grid children use `min-w-0`.
- **Touch Targets**: All interactive controls on mobile must be at least `44px × 44px` (`min-h-[44px]`).

## 5. Accessibility & Motion
- **Contrast**: Maintain WCAG AA contrast on all text over translucent surfaces.
- **Reduced Motion**: Respect `prefers-reduced-motion: reduce` by disabling non-essential transitions and ambient animations.
- **Performance**: Avoid excessive stacked `backdrop-filter` layers on scrolling lists; keep blur radii controlled.
