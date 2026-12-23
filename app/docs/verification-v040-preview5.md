# v0.4.0-preview.5 visual comparison

Both visual studies use the existing React components and responsive queue mechanics. The stylesheet is scoped to an opt-in document attribute set from the visual URL parameter. The current default route is still the selected cinema-black design.

- http://localhost:8811/?visual=mist — low-saturation cool blue-green atmosphere, semi-transparent layers and white actions, inspired by the first user-provided reference.
- http://localhost:8811/?visual=volt — graphite gray cards, lime actions and a light active item, inspired by the other three user-provided references.

Build, 30 automated tests and 5 Sites checks passed. In isolated Chromium, both routes passed opening/closing the desktop sidebar, phone queue, add form, bookmark dialog, audio-start preference, landscape fullscreen, and exiting fullscreen. At 390×844 the two-row bottom sheet was 305px high with 12px bottom padding in each design. Tested iPad 1194×834 and phone landscape 844×390. Default route does not set a visual attribute. These are browser viewport and interaction checks; physical-device testing remains open.

The comparison uses identical existing cover images/test bookmarks. [Screenshots and comparisons](../output/playwright/v040-preview5/).
