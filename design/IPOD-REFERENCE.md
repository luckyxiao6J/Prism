# Cover Flow reference study

Source: user-provided 2568c578a904439bb97132176e46645a.mp4 (15.033s,
720x1280). Inspected 16 overview samples and 16 consecutive decoded frames from
1.100s to 1.600s at 1/30s steps, cropped to the device display. Contact sheets
are in data/ipod-contact.png and data/ipod-detail.png.

## Observations, not recovered implementation parameters

During the sampled turn, a left-side cover rotates toward the center while the
old central cover rotates and recedes toward the right. Other side covers move
at the same time. The outgoing cover remains in the row; the incoming cover is
already visible beside it. There is no central zoom/fade replacement and no
complete screen-width fling. The movement slows toward the final pose; a distinct
overshoot cannot be resolved reliably from this handheld 30fps recording.

Estimated side angle: 55–65 degrees. Translation depth cannot be uniquely
recovered without camera/display calibration. This implementation chooses 60deg,
-150px depth with 1000px CSS perspective. Spring stiffness 260, damping 32,
mass .9 is a near-critically-damped implementation choice, not an extracted
firmware constant. Center-to-neighbor spacing .78 cover-width and stacked-side
spacing .24 cover-width preserve the observed fan arrangement.

## Implementation

CoverFlowScene uses one shared MotionValue for the continuous logical row position,
plus a normalized pointer offset. Every record derives x/z/rotateY/scale from its
distance to that position. State changes only on a track boundary. Keyed record
nodes remain mounted and move into/out of the center instead of being replaced
by AnimatePresence. A bounded window holds at most seven cards. Looping uses
unwrapped logical positions; shuffle avoids misleading adjacent previews.

Shared 3D ancestors retain preserve-3d, perspective1000 and transform-only
promotion. Mode changes move the album container sideways; neighbor visibility
is animated per record, never by fading a shared preserve-3d ancestor.

The base is #0a0a0a. A cached 24px image sample picks a bright dominant cluster,
mixes 85% luminance gray into it, and paints a static radial fog at 15% opacity.
No moving/blurred background. Alpha reflections fade before text; no black
rectangle is painted behind them. Static fine grain covers the app shell.

## Verification

Build and twelve queue/lyric/gesture tests pass. Electron integration covers
sub-threshold return, next/previous pan, neighbor clicks, center pose, lyric seek,
small-window fit. A mode-return sample retained the scene and all record nodes;
all 87 observed animation frames kept 1000px perspective, preserve-3d and side
tilt. Occasional frame-time gaps remain in integration sampling; this study
does not establish unconditional 60fps.
