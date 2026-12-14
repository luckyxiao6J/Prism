# Ambient light and floating transport

The user approved the carousel and requested changes only to background and
transport materials. CoverFlowScene geometry, pointer input and inertia code
were not changed. The existing 24px cached artwork sampler now keeps two muted
dominant clusters. Two fixed 120px-blurred orbs sit at opposite screen edges at
26% group opacity. No drift/scale or blur animation runs during dragging.

The fullscreen transport is an independent, at-most-800px panel: 32px corner
radius, #1a1a1a at 60% opacity, 10% white border, subtle inset highlight and
shadow, 32px backdrop blur. Bottom spacing is 24px, or 16px in short windows.
It is a sibling of the 3D stage, never an ancestor that could flatten the scene.
The regular library transport remains unchanged. Reduced transparency and
increased contrast remove blur and use an opaque panel; background glow hides.

This follows the requested apple-design skill's Materials > Liquid Glass
principle: material highlights functional controls. The CSS treatment is not
native Apple Liquid Glass, and exact numbers are project choices.

Build and dedicated Electron material checks passed at 1280px and 900x620:
blur, fill, corners, bottom breathing room, scene retention through lyric modes,
and opaque fallback were verified. The broad legacy cover-drag test encountered
a title-timing expectation failure after its reverse drag; dedicated geometry
checks and velocity-aware inertia regression are used to assess this change.
No unconditional frame-rate claim is made.
