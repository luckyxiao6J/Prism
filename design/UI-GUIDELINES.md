# UI development guidance

Use the user-requested apple-design skill in `apple-design/SKILL.md` for subsequent UI work.
Source: https://github.com/dickwu/apple-design-skill (retrieved 2026-12-12).
Read the relevant local references before implementing or reviewing a screen.

This is a Windows Electron app: translate HIG principles through `references/cross-platform.md`.
Keep native Windows window controls, accessible keyboard behavior, and system font fallbacks.
Do not embed SF font files or claim CSS glass is native Apple Liquid Glass.
Radii, shadows and spring constants are implementation choices, not official Apple measurements.

The player remains dark as requested. The current work is an immersive view inside the app window,
not an OS full-screen mode. Test at the minimum supported window size (900×620), larger sizes,
keyboard-only navigation, reduced motion, reduced transparency and increased contrast.
