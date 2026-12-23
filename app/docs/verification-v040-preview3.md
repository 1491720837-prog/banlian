# v0.4.0-preview.3 unified queue

## Design decisions

The user selected the near-black IINA-inspired option in v0.4.0-preview.2 and supplied a simple queue list and desktop player screenshot. The prior composer and right-side floating queue are consolidated into a single queue panel mounted in the app shell. At widths of 768px and above it occupies a left column, except compact phone landscapes up to 1000px wide and 600px tall. On compact devices it becomes a dismissible bottom sheet. It starts closed on phones and open on desktop/iPad. Normal mode restores its pre-fullscreen open state; entering fullscreen collapses it. Selecting a queue item keeps the side panel open and dismisses the phone sheet.

Adding a URL reveals the form in the same queue, and the form closes on successful addition or panel dismissal. Video volume and bookmark buttons stay on each video. Native rate, precise seeking and play/pause are grouped in its video settings popup. Embeds retain start-sound preferences, manual bookmarks, source alternative actions and their original playback behavior.

## Reproducible verification

- `cd app && npm run build && npm test && npm run test:sites`: build passes, 30 automated tests and 5 Sites checks pass. Existing large HLS bundle warning persists.
- Local Chromium viewport test at 1440×900 desktop, 1194×834 iPad landscape, 390×844 phone portrait and 844×390 phone landscape. Verify default left queue, collapsed add input, real local Bilibili link addition, keyboard reordering, selecting a course while content iframe stays mounted, opening/closing/resizing queue, fullscreen entry collapse and same queue element reuse, restoring prior queue state, compact sheet positioning, swipe of the sheet handle, volume preference, bookmark dialog, fullscreen exit.
- In this layout/identity test, the Bilibili iframe network request is replaced with a minimal local HTML fixture to check that the iframe DOM identity and URL remain stable. This does not verify provider video or audio playback.
- Real native file control check used a locally generated 5-second MP4 test file in an isolated browser. Select the current course, open its video options, attach the local file, open the 1× control, set 1.5×, play and pause, seek to 2 seconds, adjust volume to 25%, and restore Bilibili. Verified actual HTMLMediaElement playbackRate=1.5, currentTime near 2 seconds, volume=0.25, and restoration of the embed. The test file is not a copy of the user's exercise video.
- Fullscreen follow-up tested actual pointer drag and keyboard inset resize, bookmark input focus after 3.8 seconds in fullscreen, and automatic landscape fullscreen plus bottom sheet with Chromium touch emulation.
- Impeccable detector reports three visual warnings for the intentional sidebar separator, reference-matching selected-item leading rule, and Arial Narrow wordmark. These are part of the user-selected visual reference.
- Browser viewport and fixture checks do not establish real Android/iPad simultaneous playback or solve Bilibili cross-origin live audio and speed restrictions.

Evidence in [output/playwright/v040-preview3](../output/playwright/v040-preview3/). The native check screenshots show the generated test video. The other screenshots use existing demo covers or queue entries.

## v0.4.0-preview.4 content-sized phone sheet

At 390×844 in isolated Chromium, the empty, one-item and two-item sheet heights were 222, 227 and 298 CSS px. Bottom gap after the add button was 12 px. With the add form open the sheet measured 450 px, and it returned to 298 px on collapse. A nine-item test queue reached the previous 489.52px maximum height and scrolled internally. At 844×390 fullscreen the sheet remained bottom docked and capped at 241.8px, with internal scrolling. Build, 30 automated tests and 5 Sites checks passed. These are browser viewport checks; physical-device review remains open.

[Short queue, expanded form, and long queue screenshots](../output/playwright/v040-preview4/).
