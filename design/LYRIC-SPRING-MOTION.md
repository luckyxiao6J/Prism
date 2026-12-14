# Lyric spring motion

Auto following uses a MotionValue animated with type:spring, stiffness:100, damping:20, mass:1. Wheel/key/touch browsing accumulates a target instead of jumping the displayed position; its spring uses stiffness:170 and damping:26. Retargeting carries the current velocity and repeated identical targets do not restart motion. These are project tuning values, not Apple-specified constants.

The track owns an explicit translate3d transform and will-change:transform. Only index changes initiate normal following; layout/font/visibility changes and the manual-browse resume timer are explicit exceptions. Geometry stays cached outside audio updates and animation frames. Reduced motion moves directly to the target.

Font changes update the CSS variable once, then use an 180ms FLIP scale around the current row to soften the change without interpolating font size and relaying out every row each frame. The preference remains in localStorage. The top-right controls are absolute, borderless and 30% opaque at rest, fully visible on panel hover or keyboard focus. Touch and increased contrast keep them visible.

Validation: build/typecheck; bilingual lyrics, size bounds, preference restoration, reduced motion and same-line no-DOM-mutation regression; frame samples of spring travel and cumulative wheel input. The motion check measures layout after the initial audio-time/line update to distinguish that boundary from continuous spring frames. See data/lyrics-spring-ui.json and data/lyrics-upgrade-ui.json.

Skill guidance read: apple-design/SKILL.md; references/hig/motion.md (Best practices and Providing feedback) and typography.md (Ensuring legibility). The motion is cancellable, follows input, and honors reduced motion; hover controls retain keyboard/touch access.
