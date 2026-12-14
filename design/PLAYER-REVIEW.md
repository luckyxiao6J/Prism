# Two-stage player review

Reviewed 2026-12-12 against the locally saved apple-design references.
Scope: Windows Electron, dark immersive view within the application window.

## Summary

Good. Album artwork is the primary content; disclosure reveals a second lyrics
column while preserving the artwork as the spatial anchor. Static original demo
lines are explicitly labeled, and no synchronized-lyrics claim is made.

## What works

- `motion.md › Providing feedback`: “Let people cancel motion.” Close and Escape
  are always available; reduced motion removes the spring and layout morph.
- `materials.md › Liquid Glass`: “Don’t use Liquid Glass in the content layer.”
  Artwork remains an ordinary image; the blurred artwork is standard background
  treatment. Only floating playback controls approximate glass with CSS.
- `typography.md › Using system fonts`: “don’t embed system fonts”. The local
  system font stack falls back to Segoe UI on Windows; no SF files are bundled.
- `modality.md › Best practices`: “Always give people an obvious way to dismiss
  a modal view.” Native dialog contains keyboard focus, provides a close button,
  accepts Escape, and restores focus to the entry button.
- `layout.md › Adaptability`: layout responds to available space. Verified at
  900×620 and the regular desktop width. Native title-bar controls remain visible.
- `accessibility.md › Vision`: conservative brightest-background calculation
  uses pure-white artwork under the 82% dark overlay. Primary #f5f5f7 against
  #38383d: 10.71:1; secondary #c6c6ce: 6.87:1. Both exceed 4.5:1.
- Main icon buttons have 44×44 px hit areas, a 48×48 px play button, accessible
  names and visible keyboard focus. Sliders have 28 px high hit areas.
- Reduce Transparency and Increase Contrast replace translucent surfaces with
  opaque fills. Forced Colors uses system colors.

## Craft notes

Implementation choices, not Apple-mandated values: 14 px artwork radius, 22 px
panel radius, 18/48 px soft shadow, spring stiffness 300 / damping 32 / mass 0.9.
The spring is a physical interpolation, not a claim of exact native animation.
Lucide supplies all icons; these are not SF Symbols.

## Platform notes and limits

CSS glass approximates Apple materials; it is not native Liquid Glass. The
current app stays dark per the user's brief. This change does not claim to make
the entire existing app HIG-compliant, introduce native OS full-screen mode,
or supply real lyric synchronization. Native screen-reader audit and extreme
text-scaling checks remain outside this framework verification.

## Runtime verification

`tests/now-playing-ui.cjs` checks both states, return transition, minimum window,
focus restoration, reduced motion/transparency, and no duplicate Audio instance.
First/second artwork widths observed: 408/360 px. Typecheck and build pass.

## Cover Flow update (2026-12-13)

First-layer artwork supports horizontal pointer dragging, small 3D rotation and
scale feedback. A 20%-of-window displacement or a deliberate 700 px/s flick
selects the previous/next queue item. A short drag uses bounded inertia with a
spring return; successful gestures and transport buttons share directional
exit/entry springs. These thresholds and constants are implementation choices.

Reduced Motion removes rotation, scale, spatial transitions and inertial return
while retaining drag and buttons. Drag completion suppresses the cover click
to avoid accidentally opening lyrics. Exiting covers are disabled for pointer
and keyboard input. Random mode hides neighbor previews because the eventual
random selection cannot be inferred from adjacent queue positions.

Verified with actual Electron mouse input: sub-threshold return, left/next,
right/previous, 3D transform during drag, no accidental lyrics, one settled
cover after button navigation, and normal lyric entry after dragging.
Twelve queue, lyric and gesture tests pass, as does the production build.

## Night-stage rebuild

Replaced full-window blurred artwork with an opaque black/gray radial stage and
one small static-blur album glow at 10% opacity. The cover has a shallow physical
edge and a flipped-image reflection using a gradient mask and static micro-blur.
Playback controls have transparent fills and no panel border.

Cover and lyrics remain mounted across mode changes. Absolute positioning keeps
layout stable; mode animations use transform and opacity only. Hidden lyrics
are inert and aria-hidden, and stop auto-scrolling. Lyric rows enter with a
capped stagger. Neighbor sharpness is a crossfade between pre-blurred and sharp
images rather than a continuously animated blur filter. Specular feedback now
uses a translated overlay instead of changing background-position.

Global user-select and native image dragging are disabled; draggable surfaces
have grab/grabbing cursors. Mouse integration tests verify spring return, both
skip directions, no accidental lyric toggle, retained lyric DOM, correct split
layout and no overflow at 900×620. Runtime checks do not constitute a frame-rate
benchmark; precise frame-time profiling remains a separate validation.

## Ambient mesh and artwork continuity

The stage now samples a 24px cover thumbnail into two distinct weighted color
clusters, caches the palette, and renders three radial-gradient orbs with static
110px blur at 25% group opacity. Transform-only drift loops last 30–44 seconds.
Reduced Motion keeps the orbs stationary. A 3% SVG grain overlay stays below
the artwork and text. Metadata has an explicitly transparent background and a
small text shadow; the reflection uses a softened entry and gradual fade.

Songs sharing an artwork URL retain the decoded image and composited cover
instead of rebuilding the cover/reflection/shadow stack. A single spring carries
the release velocity back to center. Different artwork still enters at x=0.
Palette sampling is deferred beyond entry frames; neighboring images are decoded
ahead of selection. Integration frame samples still show occasional long frames;
these changes do not establish consistently smooth playback on the user's device.

## Ambilight and lightweight neighbors

Two corner orbs now use 48% group opacity, with a central dark mask. Saturated
color clusters receive greater weight. Side artwork uses 200px NetEase thumbnails
in a single image layer, without blur filters or box shadows. Motion writes drag
transforms through MotionValue; no React state or store writes occur per pointer
frame. Scene layers declare transform promotion and hidden backfaces without
overwriting Motion's 3D transform. Release inertia uses power .3, timeConstant 200,
bounceStiffness 600 and bounceDamping 20; zero bounds provide the return spring.
The same parameters on dragTransition document the configuration, while manual
release animation owns inertia to avoid two competing animations.

Mouse integration verifies return, skips, centered cross-album entry, lyric seek
and 48% ambient opacity. Release sampling still encountered a roughly 70ms gap;
this is not evidence that all stutter has been eliminated.

## Frozen ambient stage

The palette and 48% opacity remain, now painted as two static CSS radial
gradients. AlbumGlow is memoized, with no Motion components or animation loops;
only a changed cover initiates palette extraction. The absolute background uses
z-index -1, pointer-events none and strict containment. The album container uses
layout/style containment (not paint containment, which would clip reflections).
Side covers now animate only X translation and opacity. Reflections use a static
gradient overlay, with no filter or mask-image. Runtime checks confirm zero
background animations, 2D-only neighbor matrices, and preserved controls/lyrics.
The release sampler still recorded a 55.5ms frame gap. Stable 60fps is not yet
demonstrated, and CSS layer promotion alone cannot guarantee it.

## Directional iPod transitions

Cover Flow now uses 1200px perspective and song IDs as presence keys, with
popLayout and direction passed through presence custom data. Next exits left
and enters from +300px at .8 scale; previous reverses those transforms. The
outgoing drag offset remains intact. Presence owns departure, while manual
inertia owns sub-threshold return; no per-frame React state is written.
Neighbor covers are real buttons, with inward 3D tilt and thumbnail artwork.
The complete playing surface disables filter and backdrop-filter; neighbor
dimming is a static overlay. The palette and static ambient background remain.
Window tests verify 1200px perspective, skips, spring return, lyric seeking and
settled centering. Release sampling still showed an occasional ~56ms gap, so
the implementation does not substantiate an unconditional 60fps claim.

## Depth-only selection and transparent reflections

Selection now animates only scale, z and opacity: entry .6/-200 to 1/0;
departure .5/-200 with zero opacity. No horizontal selection translation or
directional rotation remains. The spring uses stiffness 200 and damping 25.
Pointer dragging retains its X/rotation feedback independently of selection.
Reflections use a 30%-to-zero alpha mask and brightness(.5)/contrast(.8), with
no solid background overlay. Metadata is laid out below the full reflection.
Side artwork is scaled to .8 with a 60% black overlay. Window tests confirm
metadata below the reflection, actual filter/mask values, small-window layout,
neighbor clicks, lyric seeking and settled centering. Ambient colors remain static.
