# v0.4.0-preview.6 rounded Volt

The selected fluorescent yellow-green variant is now the default URL. The historical Mist review URL remains accessible. The queue maintains both sidebar and compact sheet presentations. Direct queue close X was removed. The grip is an accessible button for keyboard/tap, captures a downward pointer or touch swipe, and the existing backdrop and Escape dismissal continue to work. On desktop/iPad the player toolbar queue toggle controls the open state. The paired-screen mark is shared visually between the header SVG and 192/512px app icon PNGs.

Validation in Chromium: default theme, brand image loading, no duplicated desktop close button, pill-shaped selected tabs and primary add button, desktop and fullscreen queue toggle, mobile grip tap/keyboard/downward simulated touch swipe, add form and Escape. Mobile two-item sheet height 313px and bottom padding 12px at 390×844. Build, existing 30 tests and 5 Sites checks passed. Device-native playback behavior has not been revalidated.

[UI evidence](../output/playwright/v040-preview6/).


## v0.4.0-preview.7 content card proportions

At 390×844 the two-item sheet measures 349px with 12px bottom padding. Full rounded UI regression checks passed, including drawer dismissal and fullscreen. At 1194×834 desktop/iPad cards use the reduced radius. Build, 30 automated tests and 5 Sites checks passed. [Screenshots](../output/playwright/v040-preview7/).

## v0.4.0-preview.8 larger cards

Both target viewports verified with increased row/cover dimensions. The 390×844 two-item sheet is 381px with 12px bottom padding; desktop queue toggle, mobile touch swipe and keyboard dismissal, add and fullscreen checks passed. Build, 30 tests and 5 Sites checks passed. [Screenshots](../output/playwright/v040-preview8/).
