# Immersive library and playback color

The page hierarchy follows the requested Apple Music desktop reference: sidebar
navigation, a large editorial feature, then a scannable artwork collection.
Reference: https://support.apple.com/guide/music/welcome/mac
Design principles: local apple-design skill, Layout > Visual hierarchy,
Materials > Liquid Glass / Standard materials, Motion > Best practices.

LibraryShowcase presents real account playlists, not synthetic recommendations.
Account mapping retains validated HTTPS artwork and plain-text descriptions;
missing images have a music-symbol fallback. Featured and grid actions open the
existing track list or request tracks and invoke the existing queue playback.
No new recommendation endpoint is claimed. An account with one playlist shows
one real card. Guest, empty, loading and error states are explicit.

The feature uses a static blurred artwork backdrop with a dark readability layer,
plain white primary action and glass secondary controls. Grid content is borderless;
only the transient play control is glass. Hover lift uses a damped spring, with
keyboard-visible play controls and reduced-motion handling. Sidebar glass allows
a subtle low-saturation, 42-second background drift to remain visible. That drift
pauses while fullscreen playback is open. Reduced-transparency/contrast variants
use solid backgrounds and reduced-motion disables ambient animation.

Playback restores richer sampled album hues, with 30% static blurred edge glows,
a vignette and dark text shadows. The approved CoverFlowScene and its pointer /
inertia implementation were not changed, and the floating transport is preserved.

Validation: production build and 22 account/queue/lyrics/inertia tests pass.
Actual Electron checks verify real cover loading, grid-to-playlist navigation,
hero-to-audio playback, 900x620 layout, reduced motion/transparency and pausing
home ambience during playback. Recommendation content remains limited to the
account library until a real recommendation API is separately connected.
