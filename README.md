# Portfolio — [vuthycheam.com](https://vuthycheam.com)

Personal portfolio site of **Vuthy Cheam** — Computer Science student at Siam University,
in the joint program with La Trobe University.

## About

A hand-written static site with no framework, no bundler, and no build step — just HTML,
CSS, and vanilla JavaScript served directly from this repository.

The design is built on a fixed modular grid: thin rules at 3%, 33%, 67%, and 97% with plus
marks at every intersection. Content is positioned against that grid rather than centred in
a container, and the motion work is written to respect it — panels come to rest on grid
lines, boxes align to cell edges, and transitions hand off from one page's grid to the
next. Type is monospaced throughout, with a restrained palette of off-white, near-black,
and a single accent.

## Features

**Page transitions** — clicking an internal link pulls two vertical lines inward until they
meet, wiping the page blank; the destination pushes them back out. Each page owns where its
lines rest: the home page has a grid, so they settle onto it at 3% / 97%, while other pages
have nothing to rest on and settle at the page edges. A trip out of home therefore starts
on the grid and ends at the edges, and the trip back does the reverse.

**Contact page intro** — the row of contact boxes assembles from a single dot. It comes
apart into a vertical column of eight, and on the way apart each one is simultaneously
squaring off into a rectangle and lifting its black to reveal its own colour — separation,
shape, and colour all driven by one progress value. The resolved column then unrolls into
the horizontal row while zooming the rest of the way in.

**Scroll-driven contact rail** — the boxes scroll horizontally and respond to swipes in any
direction. They shrink as you scroll away from centre, and each carries its own artwork
keyed to its distance from the middle: `EMAIL` slides so only `IL` or `EM` shows at either
extreme, the LinkedIn letters separate, the X glyph scales, and the info circle drifts.

**Preloader** — a counter and progress line on first load, skipped automatically when you
arrive through a page transition so in-session navigation stays seamless.

**Details** — click-to-copy email, live Bangkok time badge, and mobile visitors redirected to a desktop-only notice
(with search-engine and link-preview crawlers explicitly exempted so the site still indexes).

**Reduced motion** — every animated system checks `prefers-reduced-motion` and falls back to
the settled state.

## Tech Stack

| | |
|---|---|
| **Markup** | HTML5 |
| **Styling** | CSS3 — custom properties, flexbox, transforms, keyframe animation. No preprocessor. |
| **Behaviour** | Vanilla JavaScript, organised as independent IIFEs that each guard on the elements they need |
| **Type** | Google Fonts — Space Grotesk, Press Start 2P, Silkscreen, VT323, Jersey 10, Boogaloo |
| **Hosting** | GitHub Pages with a custom domain |
| **Tooling** | None — no build, no dependencies, no package installs |

## Project Structure

```
portfolio/
├── frontend/                    the website, everything a browser loads, published as is
│   ├── index.html               home: name, WORK, / PLAYGROUND, and links, About and Contact pop-ups
│   ├── journey.html             Journey
│   ├── playground.html          Playground: Tokenz, Sole Vault and GAir screens and motion
│   ├── lab.html                 Lab: academic and self-initiated projects
│   ├── contact.html             contact
│   ├── about.html               about (fallback for Who is)
│   ├── desktop-only.html        shown to mobile visitors
│   ├── favicon.ico  CNAME  robots.txt  sitemap.xml
│   ├── css/style.css            all styling for the site
│   ├── js/
│   │   ├── main.js              all behaviour, one self-contained block per feature
│   │   └── grainient.js         the Instagram box's animated gradient on contact (WebGL2)
│   └── assets/
│       ├── icons/               favicons and the VC logo
│       ├── images/<page>/       images that belong to one page (about/avatar.png)
│       └── projects/<project>/  one folder per project: gair, solevault, tokenz
│           ├── logo.svg
│           ├── images/          web-sized stills and posters
│           ├── videos/          screen recordings and motion
│           └── source/          full-size design exports (local only, git-ignored)
│
├── docs/                        notes, and the screenshots below
├── scripts/organize.py          keeps this layout: checks, files strays, rewrites links
├── .githooks/pre-commit         runs the organiser before every commit
└── .github/workflows/           the same check on every push, and the deploy
```

`frontend/` is published as the site's top level, so `frontend/index.html` is
`vuthycheam.com/`. The pages and the four files beside them stay at `frontend/`'s top level.

### Keeping it organised

The layout above is enforced, not just described. `scripts/organize.py` holds the rules, and
before every commit it:

- **files strays**: a CSS or JS file goes to `frontend/css/` or `frontend/js/`, a note to `docs/`, a picture inside a
  project folder to its `images/` or `videos/`, and anything named `<project>-<name>`
  (e.g. `gair-boarding-pass.png`) into that project, wherever it was dropped;
- **renames** to lowercase-with-hyphens (`Hero Shot.PNG` → `hero-shot.png`);
- **rewrites every link** in the pages to a file it moves, so nothing breaks;
- **stops the commit** if a page links to a file that doesn't exist, or a file has no
  obvious home (it says where things go), and lists assets nothing uses.

```bash
npm run check        # report only
npm run tidy         # move what has an obvious home, now
npm run setup        # once per fresh clone: turn on the pre-commit hook
python3 scripts/organize.py move OLD NEW   # move a file and update every link to it
```

To start a new project, make `frontend/assets/projects/<name>/`; from then on `<name>-…` files are
filed there automatically.

## Installation

There is nothing to install. The site is plain files, so any static server will do:

```bash
git clone https://github.com/Creyvc/portfolio.git
cd portfolio
npm run dev          # or: python3 -m http.server 8000 --directory frontend
```

Then open <http://localhost:8000>.

`package.json` declares no dependencies — `npm install` is unnecessary, and the `dev` script
is just a convenience wrapper around Python's built-in server. Opening `frontend/index.html` directly
from the filesystem mostly works too, though a server is preferable so relative paths and
fonts resolve exactly as they do in production.

## Screenshots

**Home**

![Home page](docs/screenshots/home.png)

**Contact**

![Contact page](docs/screenshots/contact.png)

## Deployment

Pushing to `main` publishes the site: `.github/workflows/deploy.yml` uploads `frontend/` to
GitHub Pages (the repository's Pages source is set to GitHub Actions), and the custom domain
`vuthycheam.com` is set in the repository's Pages settings, with `frontend/CNAME` kept beside it.

---

## Notice

This repository is published as part of my professional portfolio to demonstrate my skills
and experience.

The project was developed with the assistance of AI tools and reflects my implementation,
customization, integration, testing, and deployment.

© 2026 Vuthy Cheam. All rights reserved.

No license is granted for copying, modifying, redistributing, or using this source code
without prior written permission.

> There is intentionally **no `LICENSE` file** in this repository. Its absence is not an
> oversight — under default copyright law, all rights are reserved.
