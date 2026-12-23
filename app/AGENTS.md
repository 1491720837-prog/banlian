# Prototype Instructions

## Product decisions

- v0.4.0-preview.8: User confirmed the existing card corner radii and requested higher rows and larger thumbnails on web and phone. Use 92×64 desktop/landscape and 110×76 portrait phone thumbnails with increased vertical padding, retaining radius and responsive sheet behavior.

- v0.4.0-preview.7: User requested more restrained content-card corners and less flattened phone rows. Use 16–18px card radii, 10–11px thumbnail radii, and larger portrait-phone thumbnails/row height. Buttons and tabs retain the selected capsule styling.

- v0.4.0-preview.6: User selected Volt fluorescent yellow-green. Make Volt default, use full capsule controls and segmented tabs with more generous card/video corner radii. Remove the side queue and sheet X close control; desktop/iPad uses the existing queue visibility toggle, compact sheet supports downward handle swipe and accessible tap/keyboard dismissal. User requested a more distinctive dual-video-window app icon.

- v0.4.0-preview.5: User confirmed the existing interaction and information architecture and requested two visual studies based on supplied references: blue-green mist and white rounded controls, or graphite with yellow-green actions and light active cards. Review via `?visual=mist` and `?visual=volt`. Keep the current default appearance until the user chooses.

- v0.4.0-preview.4: User asked to eliminate the unused blank area below the add button in the phone bottom sheet. Use intrinsic content height with the existing portrait/fullscreen maximum-height limits. Long lists remain internally scrollable; opening the add form increases the height only as needed.

- v0.4.0-preview.3: User chose the IINA-inspired near-black and rounded button treatment. They explicitly requested a single responsive queue component: default expanded left collapsible sidebar on desktop/iPad, bottom sheet on compact phones, collapses on entering fullscreen and reopens on the same side/sheet. Queue tabs and list first; add link form is revealed only on demand. Remove the persistent horizontal dual-control shelf and duplicate switch/drawer navigation. Keep playback settings, volume, native rate/seek and manual bookmark accessible on their respective video; previous Bilibili constraints and independent queue/position semantics remain. Preserve mounted players while showing/hiding queues or entering fullscreen.

- v0.4.0-preview.2: The user requested dark background and light foreground text, icons, and borders for the Distill preview. Adopt Hang Later's original dark charcoal palette with ivory type, stronger legible control outlines, and inverted primary actions. The other two references (Linear cool gray, IINA cinema black) are screenshot-only comparisons for review. Preserve the existing preview route and player functionality.

- v0.4.0-preview.1: The user asked for Impeccable Distill and provided Hang Later screenshots and repository (https://github.com/yuxuanfuego/hang-later) as the visual reference. Prefer warm paper-white and gray surfaces, black actions, thin rules, bold compact Chinese headings, monospaced time/count metadata, and paper-tinted active rows. Keep queue and playback focused, with two mobile navigation items. Preserve the prior media and sync behavior. This is a review branch awaiting the user's aesthetic feedback.

- v0.3.9: Bilibili's desktop external player accepts 1/0, but its mobile redirect's boolean parser requires "true". Preserve string booleans for mute and use "true" for autoplay when the user chooses silent start. Do not change mobile audible tap-to-start. This controls startup only, never a live volume slider.

- v0.3.8: Allow a user-selected MP4 for the current Bilibili course. Store it in browser IndexedDB keyed to the course, use the native slider, and never upload its bytes. The linked Bilibili item and bookmark remain in sync; other devices need their own copy. Do not present embedded start mute as a reliable live volume control.

- v0.3.7: Report which user-requested capabilities work, which are limited and why the chosen approach has those limits before presenting instructions. Bilibili sound preferences apply only the next time a video is opened and must never restart current playback. The verified publisher MP4 for BV1GQgg6yEy5 is a separate queue item that supports direct playback control.

- v0.3.5: Keep the inset drag and resize handles directly available in fullscreen when the timelines auto-hide. Put each controllable track’s volume adjustment over its own video; for official Bilibili embeds show instructions for the embedded controls.

### v0.3.3 cloud source verification

- The user authorized Feishu Miaoda cloud deployment. Sites now relays media to the authenticated Miaoda backend; the main URL, private access, and R2 sync remain in Sites. Never require the development computer for production.
- Both cloud environments still receive Bilibili HTTP 412. Mango manifests and byte ranges passed on Miaoda, but this does not prove continuous Android/iPad dual playback. Preserve this limitation in release notes.
- v0.3.4: The user selected official Bilibili embedding. Save user-entered bookmark seconds via existing progress sync, and pass them as the documented initial time when resuming. Never estimate a Bilibili playhead from elapsed time. Keep Mango and direct media on the existing native player.

### v0.3.2 user amendments

- Phone landscape and explicit phone/iPad fullscreen must fill the available viewport. Hide both timelines initially; tap to reveal and auto-hide after 3.5 seconds. Controls overlay the picture, never reserve stage height.
- Request landscape orientation; use CSS immersion when native element fullscreen is unavailable. Safari may still require manual device rotation. Preserve the same two video elements and independent positions. Explicit exit must not immediately auto-enter again.
- Production Bilibili calls returned HTTP 412. Do not report cloud playback fixed until production source and Range checks pass. An authenticated alternate cloud video backend can be configured; never use the user's computer as that backend.

### v0.2.0 user amendments

- The add screen must be queue-first: link field plus two queue tabs, then covers/titles, drag sorting and small resume chips. No marketing copy, large placeholder cover or separate continue card.
- Both queues resume their own saved position by default. Reordering must preserve selections and bookmarks.
- Support touch pinch/move and free corner resize on the inset. Keep independent playback speed for each track (0.5/0.75/1/1.25/1.5/2/3).
- Clearly distinguish playable media sources from web bookmarks. MangoTV public episodes can use the experimental HLS adapter; programme topics require explicit episode selection. VIP/encrypted sources stay on the original site.
- The user explicitly requires each completed change to be committed and pushed to their private GitHub repository. Maintain CHANGELOG.md, semantic version and Git tags; do not rewrite history or commit sync keys.

- The user selected `docs/design-reference.png`: dark graphite surfaces, warm amber actions, large learning video and a movable exercise inset.
- This is now a functional personal application for Android phones and iPad. Preserve two independent queues and real media positions; never estimate watched time from elapsed wall time.
- Keep all original exercise audio. Do not introduce countdown extraction or synthesized replacement prompts.
- Either queue may finish while the other keeps playing. There is no fixed one-hour cutoff or automatic exercise loop.
- v0.3.0: The user requires independent operation with the computer off and devices on other networks. Production uses the complete Sites Worker plus R2 conditional JSON writes; Node is an optional local development backend. Never present localhost or a LAN address as the daily-use solution.
- Do not commit `data/`, sync keys, browser profiles or `.playwright-cli/` artifacts. Document actual-device verification separately from desktop browser viewport tests.

Run the local server yourself and open the preview in the browser available to this environment. Do not give the user server-start instructions when you can run it.

Before making substantial visual changes, use the Product Design plugin's `get-context` skill when the visual source is unclear or no longer matches the current goal. When the user gives durable prototype-specific design feedback, preferences, or decisions, record them in `AGENTS.md`.

When implementing from a selected generated mock, treat that image as the source of truth for layout, component anatomy, density, spacing, color, typography, visible content, and hierarchy.

Build app UI in `src/`. Maintain `.openai/hosting.json`, `worker/index.js`, `scripts/prepare-sites-build.mjs`, and `tests/sites-worker.test.mjs` as the production Sites backend and packaging pipeline. The user’s cloud requirement authorizes replacing the former static-only Worker. Before a Sites handoff, run `npm run build` and `npm run test:sites`; the build must leave `dist/client/index.html`, `dist/server/index.js`, and `dist/.openai/hosting.json`.
