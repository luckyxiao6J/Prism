# Right content player, performance and scrobble

The player belongs to Library's right content pane. The sidebar fills the available height; the content scroll area reserves 152px for the floating controls. Minimum supported window remains 900x620.

Only player controls use backdrop sampling. Sidebar uses a fixed translucent gradient; card actions use opaque fills. Hover changes on cards use transform/opacity, with compositor hints. Album glow uses ordinary image/color blur on its own layer; it never samples the backdrop. CoverFlowScene's geometry, spring and pointer/inertia logic remain unchanged: movement updates MotionValues, React state changes occur only at boundaries. This removes identified repaint triggers, not a guarantee of zero dropped frames on every GPU.

Audio timeupdate calls the Zustand scrobble action. At >=30 seconds the action locks hasScrobbled before invoking the restricted preload bridge. It validates song ID and playback sequence so stale events cannot report a new track. Every new playback, including single-repeat, resets the flag. Network failures remain locked for that playback to avoid duplicate submissions. The requested rule uses currentTime, so seeking beyond 30 seconds also meets the threshold; it is not accumulated listening time.

Main process validates input and reads encrypted saved credentials. NeteaseCloudMusicApi.scrobble handles the /scrobble endpoint contract and encrypted /api/feedback/weblog request. It receives id, integer time, sourceid=0, saved Cookie, browser UA, Referer and Origin, and a 15s timeout. Console logs the business JSON with credential fields redacted under [Netease] /scrobble response. A 200 response confirms API acceptance, not the timing of visible profile statistics.

Validation: build/typecheck; 25 logic tests; normal and 900x620 layout plus reduced transparency/motion; fast flick, repeated drag and cancel recovery. scrobble-ipc-ui tests AudioPlayer timeupdate through Zustand and preload with a mocked upstream response. scrobble-live-ui attempts natural playback and records the actual upstream result; consult data/scrobble-live-ui.json for its outcome.

Run npm.cmd run dev in D:/Projects/glass-music to see main-process console logs while playing.

Guidance read: apple-design/SKILL.md; HIG materials, liquid-glass, motion, accessibility, layout, typography, color, designing-for-macos and cross-platform translation. Windows conventions and explicit user requirements take priority.
