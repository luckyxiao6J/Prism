# Darkroom login

Welcome now has two independently drawn scenes: a five-device front composition and a top-down deck with a connection panel. AnimatePresence mode=wait unmounts the outgoing scene before mounting the incoming scene. Selected device scales forward while other devices scale to .8 and fade with a transient 2px blur. No page or DOM subtree rotates during camera transitions. The only perspective is a fixed 8-degree tilt on the small front chassis. Reduced motion uses opacity and immediate transitions.

The connection view uses the existing NeteaseQrLogin bridge, polling, refresh, authorization and unmount cancellation. Back and Escape restore the selected device's keyboard focus. Other platforms honestly show coming-soon state. The QR screenshot from darkroom-ui uses a local mock and must not be scanned; darkroom-real-qr uses the actual API.

User-provided SVG is saved verbatim in geometry/colors to src/renderer/src/assets/prism.svg and displayed in Welcome, titlebar, sidebar and favicon. A PNG rendered from it is set as the Electron window icon. This does not create or sign a Windows installer.

Validation: typecheck/build; five devices, scene replacement, QR mount/cancel, focus recovery, coming-soon, minimum 900x620 layout, reduced transparency/motion. Tests/darkroom-ui.cjs uses a mocked API lifecycle. tests/darkroom-real-qr.cjs uses the live QR endpoint but does not simulate mobile authorization. Preserve approved player Cover Flow; it was not modified.

Applicable skill: design/apple-design/SKILL.md; material, motion and cross-platform/accessibility guidance previously loaded. The design is a web implementation inside Windows Electron, not native Apple materials.
