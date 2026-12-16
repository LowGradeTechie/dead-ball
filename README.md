# DEADBALL

The site uses Vite and Three.js. Node 22.17 and npm 11 were used for the build.

## Running locally

Run `npm ci` after a fresh checkout and `npm run dev` to start Vite. Open the address Vite prints. The routes are `/`, `/team` and `/bracket`.

Both `npm run dev` and `npm run preview` include a local in-memory tournament simulator. Use fictional details and a test image. No requests are forwarded to the tournament. The simulator starts with the supplied nine available places, an unpublished draw and no payment destination. It discards uploaded image bytes after handling the request. Restarting clears test registrations. The browser remembers the most recent team ID and phone under `deadball.team`. Use “Not your team?” to clear it. Set the environment variable `REG_CLOSED=1` before starting Vite to preview closed registration.

## Production

Run `npm run build`. Deploy the contents of `dist` with the original same-origin backend. Serve `index.html` at `/`, `team.html` at `/team` and `bracket.html` at `/bracket`. Preserve query strings. Keep API routes separate from HTML rewrites. Vite's local simulator is excluded from the build.

- The client uses the supplied POST contracts for `/api/register`, `/api/lookup`, `/api/squad` and `/api/payment`. The backend supplies payment details and review status. It must validate input, enforce capacity and control access to private team and payment data.
- Render the home page's `body[data-reg]` and both `[data-slots-left]` values from the tournament service. The static page starts at open with nine places. The local-only `/api/availability` endpoint supplies these values during development.
- The draw reads `GET /api/bracket` and defaults to the supplied placeholder. The published payload was not supplied. Check the adapter in `src/bracket.js` against a published fixture before releasing live results.
- The original backend's documented same-origin policy applies. No backend credentials or live payment destinations are embedded.

## Visual assets and checks

The SVG stored as `public/ball.svg` is the original vector file supplied as ball.png. The shader in `src/leather.js` uses its engraving and draws the curved Anton lettering, relief and lighting. The original stadium backdrop is shown in monochrome. The stadium and red brush stroke are generated artwork. The grain, grass and wind are procedural. Drag the ball horizontally to inspect the surface. Release to return the wordmark to the front. Fonts are bundled locally.

Run `npm test` with Chrome installed for a fresh build and a disposable local preview test. With Vite running on 127.0.0.1 port 5173, `node tests/capture.mjs bake` writes visual checks and WebP fallback renders to `.test-output`. Copy the regenerated WebP files to `public` when changing the ball. Browsers without WebGL use these pre-rendered views with simpler rotation. Reduced motion disables idle movement and drag rotation and uses discrete section changes.

Run `node tests/layout.mjs` against the development server on port 5173 to check the opening controls and the ball placement in each section at seven viewport sizes. The local preview must have slots available for the registration link to appear.
