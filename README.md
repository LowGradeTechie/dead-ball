# DEADBALL

9v9 football tournament in Madhapur, Hyderabad, from 20 March to 4 April 2027.

[Advanced](Advanced/README.md) is the current black and red, image-free site. It includes team registration, payment review, squad editing and the knockout draw. [Basic](Basic/README.md) preserves the earlier edition as a separate project.

## Start the current site

From the repository root, run

```sh
cd Advanced
npm ci
npm run dev
```

Open the URL printed by Vite. The local simulator uses fictional team data and has no live payment destination.

## Build and verify

Run `npm test` from `Advanced` with Chrome installed. This builds the site and tests it against a disposable local simulator.

For hosting, set the project root to `Advanced`, build with `npm run build` and serve `dist`. The live tournament requires the same-origin API described in the [production notes](Advanced/README.md#production).
