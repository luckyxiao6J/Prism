# Unified desktop interface

The product is a Windows music library with a restrained dark shell; artwork
and the user's current track supply the visual identity. Preserve the existing
Cover Flow and audio lifecycle. No authentication/API/store/audio implementation
was changed by this interface pass.

## Design decisions

- Typography: one Windows system stack, 12px caption, 13px body, 14px callout,
  32px page title, with explicit leading. These are project choices, informed by
  `typography.md > Ensuring legibility / Conveying hierarchy`, not Apple metrics.
- Colors: #0d0d0d base, #171717 panel, #fff primary, #b5b5b5 secondary, #a0a0a0
  tertiary. Against the #1c1c1c opaque dialog these text colors calculate to
  17.04:1, 8.31:1 and 6.52:1 respectively. This is a token check, not a guarantee
  for every pixel of transparent artwork backgrounds.
- Layout: project 4/8px spacing scale, 10px controls and 20px cards. Regular
  windows show five platform entries; compact windows show three columns with
  vertical scrolling. Sidebar and main pane scroll independently above controls.
- Materials: blur is reserved for navigation/control surfaces. Login cards use
  simple translucent fill; modal content is opaque and scannable. The guide's
  materials principle is applied without claiming native Apple Liquid Glass.
- Motion: card feedback and login content use damped springs with Reduce Motion
  support; frequent toolbar feedback remains a short color transition.
- Accessibility: visible focus, real button semantics, selectable errors, larger
  hit regions, explicit current-track labels, reduced-transparency and increased
  contrast variants. Standard Windows titlebar controls remain intact.

## Validation

Production TypeScript/build passes. All 25 auth/account/queue/lyric/gesture tests
pass. Actual Electron tests cover login entry/exit and focus restoration, five
platform cards, compact 900x620 layout, 200% root text sizing, reduced motion /
transparency and increased contrast. Audio tests verify skip, seek, mute/volume,
auto-next and single-repeat. Cover Flow tests verify drag return, both directions,
neighbor clicks and timed lyric seek. No new 60fps claim is made.

Limits: third-party screen-reader testing, a full Windows DPI/display matrix and
every possible long playlist/title remain outside these automated checks.
The established dark-only product requirement takes precedence over generic
recommendations to support both appearances.
