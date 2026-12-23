# v0.4.0-preview.1 design verification

## Reference and design decisions

- Impeccable Distill 4.13.20, upstream commit `ffe5389fa7e3e17b82239604f6837ea1b15e47d6`. Existing product context comes from app/AGENTS.md and the running app. The detector reported an empty findings list.
- Hang Later, user-provided screenshots and [Theme.swift](https://github.com/yuxuanfuego/hang-later/blob/main/Sources/HangLater/Theme.swift). Light paper #F7F8F7, sidebar #ECEDE9, ink #252522, muted #6C6C66, border #BFC0BA, and paper row #E8E3D6. Courier New for time/count, system Chinese sans for legible Chinese text, with Arial Narrow in the wordmark where available.
- Removed repetitive navigation and guidance. Kept independent playback and queue actions, including dedicated audible/quiet start, direct native volume, manual embed bookmarks, local course and eligible content alternative. Queue management is accessible without covering the entire playback screen until requested.
- Dedicated Git review branch; cloud runtime/media protocol are unchanged.

## Checks

- `npm run build` succeeded with the pre-existing large HLS chunk warning.
- `npm test`: 30 tests passed. `npm run test:sites`: 5 passed.
- Chromium desktop browser simulated 390×844 Android portrait, 1194×834 iPad landscape, 1500×900 desktop, and 844×390 phone fullscreen. Verified iPad controls fit above navigation, queue selection and keyboard reorder, manual bookmark save/resume label, sound preference selection, access to speed alternative and local file button, queue drawer, fullscreen reveal/exit, inset drag and keyboard resize.
- These are browser viewport and UI checks with the existing demo items, including saved test timestamps. Playback posters are the app's existing covers. No new claims of live video playback, third-party volume/speed support or iPad dual-audio compatibility. Actual Android/iPad playback remains unverified for this preview.

Screenshots in [output/playwright/v040-preview](../output/playwright/v040-preview/).
