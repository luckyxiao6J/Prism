# Continuous input and inertial selection

Reviewed the user clip 7f75ceec2695972f7088b90c56adcb2c.mp4 through sixteen
time-stamped samples. The previous implementation limited pointer offset to
1.2 slots and always advanced one song. Pointer gesture cancellation had no
complete reset path; playback requests also began while the row was settling.

The persistent track now captures the native pointer, tracks distance and sampled
velocity in refs/MotionValues, and resets on up, cancel, capture loss and window
blur. A new press interrupts the settling spring immediately. No React state
updates occur on pointer movement. A projected release chooses up to five slots
in either direction. Only the final, settled slot requests audio; intermediate
covers do not trigger URL requests. A cancellation ticket prevents interrupted
flings from committing. playAtIndex preserves queue identity and the store's
existing last-request-wins guard. Preview metadata follows the visual target.

Reflection images have the same 14px corner radius as the artwork. The base is
#0a0a0a, static gray grain is retained, and cached cover-color fog uses 15% opacity.
The selected bright color is desaturated and lifted slightly for visibility.
Anonymous public image responses on the allowlisted music.126.net CDN receive
a CORS header so canvas sampling works; account and audio responses are untouched.

HIG principles applied: direct manipulation, interruptible purposeful motion,
reduced-motion handling, readable metadata and restrained materials. Momentum
projection (.22s), five-slot cap and physical constants are project choices.

Validation: build; sixteen queue/lyric/gesture/inertia unit tests; real pointer
tests crossing three to five slots with one final URL request, six consecutive
alternating drags, interrupted fling, cancellation during an active drag and
successful subsequent dragging. Actual palette sampling, 15% fog and rounded
reflection were verified. Audio controls regression verifies seek, volume/mute,
auto-next, single repeat and rapid next. Frame-rate consistency is not guaranteed
by these checks and no unconditional 60fps claim is made.
