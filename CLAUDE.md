# HARSHIT'S PORT: rules for this repo

One-page hiring portfolio: plain HTML, CSS and vanilla JS in `index.html`, content in `data/*.json`,
`scripts/build.mjs` injects the data into the page. No framework, no dependencies.

## Numbers and claims
- **Never invent or round a number.** Every result in `data/builds.json` is copied from that build's
  `evals/REPORT.md` (or its README where the report doesn't carry it). If a number changes, copy the new one.
- **Keep the misses in.** `pass: false` rows and the `misses` list stay, even when they look bad.
- Career facts come from the CV only. Show the owner anything that looks wrong; don't fix it silently.

## Links and secrets
- Links stay empty (`""`) until they are real. Every link must start with `https://`.
- A build can only be `"status": "live"` when `links.live` is filled.
- No secrets in files. `posthog_key` is a public project key (`phc_…`), nothing else goes in.
- Never commit `.env*`. Never commit or deploy `Harshit_Sinha_CV.pdf` (it has a phone number and photo).

## Editing
- Each build's session edits **only its own entry** in `data/builds.json`.
- After any data change: `npm run check`, then `npm run build:page` (or `npm run ship` to deploy).
- Don't hand-edit anything between `<!-- DATA/QUICK/META/TITLE:START -->` and `:END -->` in `index.html`:
  the build script overwrites it.
- Don't touch the build projects (`~/Projects/duekind`, `shelfsense`, `flywheel`, `beatplan`); only read their
  `README.md` / `evals/REPORT.md`.

## Page rules worth keeping
- The sky intro and the word tunnel are `position: sticky` pins. Never put `overflow: hidden` / `auto` on
  `html`, `body` or any ancestor of a pin (it makes a scroll container and sticky stops working); use
  `overflow-x: clip`.
- Tunnel words keep `transform-origin: 0 0` (the `translate(-50%,-50%)` at the end of their transform
  centres them); no `opacity`, `filter` or `overflow` on `.corridor` (it is `preserve-3d`), only on words.
- Build art is generated SVG from each build's validated hex colours; no third-party images.
- `prefers-reduced-motion` turns the pins off and shows the tunnel words as a static list.
- All data reaches the DOM as text (`textContent` / escaped strings); only `<em>` is honoured in `*_html` fields.
- Check 1440×900, 1280×720, 768×1024 and 390×844 in a browser after layout changes.
