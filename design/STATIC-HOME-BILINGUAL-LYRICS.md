# Static homepage and bilingual lyrics

Homepage surfaces no longer sample their backdrop. Artwork atmosphere uses static radial gradients from the featured cover: no filter blur, looping animation or full-window turbulence overlay. Sidebar and content pane have independent transform layers. There are no transition:all declarations in src. Floating controls retain their right-pane placement.

The lyric service returns lrc and tlyric together. Parsed translations are joined to original rows by normalized millisecond timestamp, including offsets and repeated tags. Missing or unmatched translations never create timed rows; identical translations and instrumental gaps remain uncluttered.

SyncedLyrics selects only activeLyricIndex from Zustand. Audio progress publishes at most every 250ms, while the scrobble threshold check still runs on every timeupdate. Rows are memoized. The lyric track is absolutely positioned, moves with a MotionValue transform and will-change:transform, and never invokes native scrolling APIs. Geometry is cached on initial layout, resize and font changes; ordinary time ticks do not measure the list. Wheel, touch and keyboard browse the transform track and resume following after 3 seconds. Reduced motion sets the transform immediately.

A-/A+ control --lyric-font-size from 22px to 48px. The preference is persisted in localStorage under glass-music.lyric-font-size; unavailable storage falls back to in-memory controls. Original text remains larger and translations use smaller gray text.

Validation: build/typecheck, 27 logic tests including bilingual alignment and service contract; UI checks of current-line synchronization, backward seeks, translation rendering, wheel/keyboard browsing, reduced motion, font persistence and size bounds. Same-line audio updates produced zero lyric DOM mutations. Homepage test found no active backdrop blur, glow animation, glow filter or noise overlay. In a 100-movement mouse sample it recorded zero layout and zero style recalculation, with the player idle. These observations do not promise zero dropped frames on every GPU. See data/home-material-ui.json, data/lyrics-upgrade-ui.json and data/lyrics-real-ui.json. The deterministic lyric check uses mock media/lyric replies; the real lyric check uses the actual authenticated lyric service and mocks only media/reporting.

Read design guidance: apple-design/SKILL.md and relevant accessibility, motion, typography and cross-platform references. Windows input behavior remains applicable.
