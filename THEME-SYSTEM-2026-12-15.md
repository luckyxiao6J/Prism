# Prism appearance update, December 15, 2026

The appearance dialog offers exactly two persisted modes, Static Cover Color and AM Flow. The app-specific Reduce Motion switch and persisted value have been removed. The operating-system reduced-motion preference still applies. Old space-mode values migrate to Static Cover Color.

CoverThemeProvider remains the shared palette authority. Saturation and brightness are constrained before the root CSS variables are assigned. Playback, reporting, carousel geometry and gesture physics were not changed.

AM Flow uses three radial-gradient surfaces with 36, 42 and 54 second transform/opacity animation cycles. Their opacity stays between 8 and 23 percent. No full-screen blur, animated filter or backdrop-filter is used by the background. Gradients are composited with will-change. Static noise and a vignette sit above them. The three animated surfaces are outside palette crossfades so changing tracks cannot temporarily double the animated layer count.

Hidden windows pause the flow. The obscured library atmosphere pauses while the full-screen player is open. Three consecutive 60-frame windows with a p95 above 25ms or a maximum above 120ms trigger a session-only static fallback. Frame samples remain local variables and do not update React state every frame. The fallback changes state only once. These thresholds are engineering choices and can also react to unrelated renderer load.

The 72px mini rail retains its floating margins. The expanded sidebar and its scroll area prevent horizontal overflow. A positioned brand toggle that extended 8px beyond the sidebar content was corrected. Vertical playlist browsing remains available.

The wallet wrapper is transparent with no added frame or shadow. Glass material belongs to each of the three account card surfaces, with a bounded 18px static blur and a dark readable scrim. Existing card stacking geometry remains intact.

The full-screen transition root is transparent. Only the background plane fades, so closing the player immediately exposes the existing library instead of a flat color surface.

## Validation

- Type checking and production build passed.
- Five focused theme tests passed.
- Electron appearance checks cover two modes, removal of the extra motion switch, persistence, hidden-window pause, simulated sustained slow-frame fallback, a 440-track playlist, CF pointer input, transparent close-flight frames, keyboard operation, minimum window size, and system accessibility settings.
- Three-account wallet checks cover per-card glass, absence of an outer frame, horizontal overflow, readable stacked identities, account switching and keyboard access.
- Full test run has 171 cases, 170 passed. The existing hover-paint assertion in glass-panel.css remains failing for the player-error close button. Its code was left unchanged.

Machine-specific short samples and screenshots are recorded in data/cover-theme-ui.json and data/wallet-flow-ui.json. Synthetic covers and a test audio stub isolate UI behavior. These are not official music-service playback or scrobble acceptance tests. Frame measurements do not establish smoothness on every GPU or during native window dragging.

The source and development build were updated. No installer was packaged.
