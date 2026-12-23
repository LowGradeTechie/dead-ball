# DEADBALL

The Advanced edition uses Vite, HTML, CSS and JavaScript. Run commands in this directory. Node 22.17 and npm 11 were used for the build.

## Running locally

Run `npm ci` after a fresh checkout and `npm run dev` to start Vite. Open the address Vite prints. The routes are `/`, `/team` and `/bracket`.

Both `npm run dev` and `npm run preview` include a local in-memory tournament simulator. Use fictional details and a test image. No requests are forwarded to the tournament. The simulator starts with the supplied nine available places, an unpublished draw and no payment destination. It discards uploaded image bytes after handling the request. Restarting clears test registrations. The browser remembers the most recent team ID and phone under `deadball.team`. Use “Not your team?” to clear it. Set the environment variable `REG_CLOSED=1` before starting Vite to preview closed registration.

## Production

Run `npm run build`. Deploy the contents of `dist` with the original same-origin backend. Serve `index.html` at `/`, `team.html` at `/team` and `bracket.html` at `/bracket`. Preserve query strings. Keep API routes separate from HTML rewrites. Vite's local simulator is excluded from the build.

- The client uses the supplied POST contracts for `/api/register`, `/api/lookup`, `/api/squad` and `/api/payment`. The backend supplies payment details and review status. It must validate input, enforce capacity and control access to private team and payment data.
- Render the home page's `body[data-reg]` and all three `[data-slots-left]` values from the tournament service. The static page starts at open with nine places. The local-only `/api/availability` endpoint supplies these values during development.
- The draw reads `GET /api/bracket` and defaults to the supplied placeholder. The published payload was not supplied. Check the adapter in `src/bracket.js` against a published fixture before releasing live results.
- The original backend's documented same-origin policy applies. No backend credentials or live payment destinations are embedded.

## Typography and motion

The Advanced site is dark and uses live HTML lettering throughout. The home page, ticket and draw share locally bundled Instrument Sans and the original DEADBALL variable font. The wordmark has two rows of equal width. A pointer, touch or scroll widens some letters and narrows others by the same total amount. Reduced motion keeps the letters and section entrances still.

The display lettering and numbers are built from outlines in `tools/lettering.py`. The web font ships in `public/deadball.woff2`. Python is only needed when editing the font. To rebuild it, run `python -m pip install fonttools==4.61.1 brotli==1.2.1` followed by `python tools/lettering.py` in this directory.

On large displays, hovering over a match or focusing it with the keyboard traces its route to the final. Below 1200 pixels, swipe or select a round by name.

Payment details use text and app links. Uploaded payment screenshots are compressed for submission and identified by filename and size without displaying the contents.

## Checks

Run `npm test` with Chrome installed for a fresh build and a disposable local preview test. This covers registration, team lookup, squad editing, proof upload, capacity states, the empty draw, round navigation, keyboard and pointer paths, letter widths, reduced motion and responsive layouts. The test also checks that the pages stay dark and request no images.

With the development server on 127.0.0.1 port 5173, run `node tests/layout.mjs` to check visible text and clickable controls across phone, landscape, tablet and desktop viewports. Run `node tests/capture.mjs` to write screenshots under `.test-output`. Use a fresh local simulator with open registration and available places for both scripts.
