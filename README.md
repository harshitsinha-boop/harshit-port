# HARSHIT'S PORT

*Revenue, partnerships & AI agents, shipped.* A one-page hiring portfolio that scrolls like a flight:
a framed blue sky with a hello above the clouds, a dive through the clouds into a 3D tunnel of words,
then one section per AI build (with generated art), experience and contact. A sun/moon button switches
to a night sky. Each build opens a full case file. A plain **Quick view** (`/quick`) gives the same
content in one printable page and works with JavaScript off.

Plain HTML, CSS and vanilla JS. No framework and no dependencies. Hosted on Vercel (free plan).

## Files

| Path | What it is |
|---|---|
| `index.html` | The page (CSS + JS inline). Data, quick view and meta tags are injected between `<!-- X:START -->` / `<!-- X:END -->` markers. |
| `data/profile.json` | Name, intro, stats, career, contact, the five "hiring for" lenses. |
| `data/builds.json` | One entry per build. A 5th entry adds a 5th build section automatically. |
| `scripts/build.mjs` | Checks the data, then writes it into `index.html`. |
| `assets/og-image.png` | The 1200×630 link-preview image. |

## Update a build and redeploy

1. Edit **only that build's entry** in `data/builds.json`, for example when it goes live:
   ```json
   "status": "live",
   "links": { "live": "https://…", "github": "https://github.com/…", "video": "https://…", "how": "" }
   ```
   Copy any changed number from that build's `evals/REPORT.md`. Don't round it.
2. Check and ship:
   ```bash
   npm run ship
   ```
   (`npm run check` only validates; `npm run build:page` only rebuilds `index.html`.)

The check fails on a missing required field, a status other than `live`/`shipping`, `live` without
`links.live`, a link that doesn't start with `https://`, a lens naming an unknown build, or HTML other
than `<em>` in `heading_html`. It warns about a missing `why_for` line or a missing CV PDF.

## Tailored links

Send a different link to each recruiter:

| Link | What happens |
|---|---|
| `/?lens=partnerships` | Lands with the partnerships lens on: the hello text changes, matching builds move to the top with a "Best for" tag and a why-it-matters line, the rest dim. Also `#for-partnerships`. |
| `/?open=flywheel` | Scrolls straight to that build. Also `#flywheel`; `#experience` and `#contact` work too. |
| `/?view=quick` | Opens the quick view. Also `#quick` and `/quick`. |
| `/?ref=acme` | Only tags analytics events with `ref: acme`. |

Lens ids: `revenue`, `partnerships`, `founders-office`, `growth`, `ai`. They combine:
`/?lens=growth&ref=acme`.

## Analytics (off until you add a key)

Set `posthog_key` (a public `phc_…` project key) in `data/profile.json` and run `npm run ship`. No key
means no script. Visitors with Do Not Track or Global Privacy Control on are never tracked, nothing is
stored in cookies, and no personal data is sent. Events: `container_opened` (a build section scrolled into view; the name is kept from the first design), `lens_selected`,
`case_file_opened`, `link_clicked`, `cv_downloaded` (Print / save as PDF of the CV), `quick_view_opened`,
each with `ref` when the link had one. After adding the key, open the site once and check the events
arrive in PostHog.

## Run locally

```bash
python3 -m http.server 4173
```

Then open http://localhost:4173. `/quick` only works on Vercel (it's a rewrite); use `/?view=quick` locally.

## Not published

`Harshit_Sinha_CV.pdf` stays local (it has a phone number and photo); the CV is a web page instead.
`BUILD_PROMPT.md`, `DESIGN_REFERENCE.docx`, `CLAUDE.md` and `scripts/` are not deployed.
