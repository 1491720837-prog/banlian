# v0.4.0-preview.2 design verification

## Direction

User requested inverted dark palette. Source references:

- [Hang Later Theme.swift](https://github.com/yuxuanfuego/hang-later/blob/main/Sources/HangLater/Theme.swift), existing dark palette with charcoal #212121, sidebar #171717, ivory #EFEFE9 and muted #B5B5AE. Control outlines were brightened for legibility.
- [Linear design refresh](https://linear.app/now/behind-the-latest-design-refresh), cool gray layered interface and low-emphasis chrome.
- [IINA 1.5.0 redesign](https://iina.io/blog/150-release/), media-first dark player controls.

Hang Later-inspired charcoal is the implemented preview. Linear and IINA comparisons apply temporary CSS in an isolated Playwright browser, using exactly the same functional layout and video covers. They are screenshot-only alternatives that can guide the next selection.

## Checks

- Built the preview successfully. Existing 30 automated tests and 5 Sites checks passed. Impeccable reports two font warnings for the intentional Arial Narrow wordmark declarations derived from the user-selected reference.
- In local Chromium tested iPad landscape 1194×834, Android portrait 390×844, phone landscape fullscreen 844×390.
- Reviewed the player, queue management, volume preference popover, bookmark dialog, fullscreen drawer, and native browser dark color scheme. Verified opening and closing queue and volume controls, saving a bookmark, fullscreen reveal and exit.
- Build retains the existing third-party media restrictions. No new physical Android/iPad playback claim is made.

Screenshots are in [output/playwright/v040-preview2](../output/playwright/v040-preview2/). The comparison images are based on the app's existing cover images and test bookmarks.
