# 澄音 · Prism release polish

Application-visible Glass Music labels, window/HTML titles, Electron app name and package metadata now use Prism. Chinese 澄音 remains. Saved credential directories, internal app ID and existing lyric-font preference key remain stable for continuity.

Playback controls use blur(24px) saturate(1.5) brightness(1.1), a translucent dark fill, 20% top inset highlight and soft outer shadows. Small labels use a brighter foreground for contrast; Reduce Transparency and Increase Contrast use an opaque surface. Homepage background remains static and sidebars/content cards do not regain blur.

Platform connection buttons use borderless 60% #1c1c1e, 24px blur and 24px padding. Superellipse corner-shape is used when supported, with a 32px rounded fallback. Hover animates only transform and box-shadow; backdrop filters remain unchanged. Internal text spacing uses 8px increments.

Lyric follow remains an explicit translate3d MotionValue spring (stiffness 100, damping 20). A 4px thumb sits in a 24px pointer/keyboard target. Its default opacity is 20%, hover/focus/drag 50%. Pointer capture maps movement using cached geometry; no React state updates or repeated geometry reads occur on pointer move. Automatic follow is suspended during drag, then returns to the latest active line on release, cancel or window blur. Geometry changes cancel a stale gesture. Keyboard arrows/pages/Home/End browse with existing resume behavior.

The current original line is pure white; translations are smaller 50% white below it. Font controls are hidden at rest, exposed on lyric-panel hover/focus, and always exposed for touch/increased contrast. CSS-variable size and localStorage persistence remain intact.

Validation: build/typecheck; Prism title/Chinese name, login-card hover/material/8px padding, minimum-window fit, player blur and top highlight, 4px thumb/24px target, drag while active line changes, release/cancel recovery, keyboard access, reduced transparency and existing lyric spring/font regressions. UI checks use a local media/lyric double and the actual renderer/preload. See data/prism-release-ui.json, data/prism-login-ui.json and data/lyrics-upgrade-ui.json.

Guidance read: apple-design/SKILL.md, materials.md (Liquid Glass, Standard materials), liquid-glass.md, motion.md and accessibility/typography references from preceding changes. CSS material is a cross-platform implementation; the tuning values are project choices, not Apple's official measurements. Explicit user requests govern scope.
