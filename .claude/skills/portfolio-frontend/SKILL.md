---
name: portfolio-frontend
description: How the vuthycheam.com portfolio frontend is built — stack, page anatomy, the 3/33/67/97 grid, CSS/JS conventions, design vocabulary, and how to screenshot a change. Use when creating or editing anything in frontend/ (the *.html pages, css/, js/, assets/).
---

# Portfolio frontend (vuthycheam.com)

## 1. Frontend rules (non-negotiable)

- **Static site, no build.** Hand-written HTML, one stylesheet, one script. No framework,
  bundler, preprocessor, TypeScript or npm packages. `package.json` has no dependencies
  and its only scripts run `python3 -m http.server`.
- **No new dependencies without asking.** That includes CDN scripts and new Google
  Fonts. There is no third-party code today: Matter.js was dropped on 2026-11-04 with the
  features that used it, and a three.js glass logo was tried and removed. `docs/animation-libraries.md` is a reference list,
  not permission to add anything from it.
- **Desktop only.** Every page except `desktop-only.html` starts with an inline script
  that sends phones and tablets to `desktop-only.html` and lets crawlers through. Don't
  build mobile layouts; check changes at desktop sizes (1440×900 by default).
- **Pushing `main` deploys.** Since 2026-12-20 the whole site is in `frontend/`, and
  `.github/workflows/deploy.yml` publishes that folder as the site's top level (Pages source:
  GitHub Actions; custom domain vuthycheam.com). Never push, and only commit when asked. The
  served pages must stay at `frontend/`'s top level.
- **Respect reduced motion.** Every animated system checks
  `prefers-reduced-motion: reduce` and falls back to the settled state. New motion must
  do the same.

## 2. How the site is built today

Everything below is inside `frontend/` (the owner asked for one folder for the frontend,
2026-12-20); the repo's top level holds only README, package.json, docs/, scripts/ and config.

```
index.html            home: plain paper, header line (just the time; the name and the X/FPS/Y HUD were removed 2026-11-05),
                      bottom-centre lockup with its intro
about.html            about ([CLOSE] only); fallback for WHO IS on a modified click / no JS
journey.html          Journey (the lockup's JOURNEY): [CLOSE] and "COMING SOON", dead centre, in
                      light text over a glitching pixel field (.pixel-bg, after thibaud.film)
playground.html       Playground (home's PLAYGROUND,): [CLOSE] and a decrypting "COMING SOON",
                      dead centre, in ink on plain paper (body.playground); nothing else yet
lab.html              Lab: academic + self-initiated projects (the lockup's WORK/LAB); no title,
                      just the work list (.work-row, hover logo preview), centred
contact.html          contact boxes rail
desktop-only.html     mobile notice; self-contained inline <style>, loads nothing
css/style.css         ALL styling (~880 lines)
js/main.js            ALL behaviour (independent IIFEs)
js/grainient.js       the owner's plain-JS port of React Bits' <Grainient /> (copied from
                      ~/tokenz/frontend) plus one local, opt-in `wander` option (meandering
                      scroll heading and a roaming gradient angle, so colours go anywhere);
                      re-copying the original would drop it
assets/icons/         the VC mark (2026-12-20): logo.svg + favicon.png / logo-white.png, the tab
                      icon, transparent, the mark filling the width, #111111 in light mode,
                      white in dark; apple-touch-icon.png the mark on white; logo.png (og:image,
                      1200x630) and logo-lockup.svg the mark with the name. favicon.ico at the
                      root (16/32/48)
assets/projects/<p>/  one folder per project (gair, solevault, tokenz): logo.svg (trimmed to
                      the mark), images/ (660x1434 web stills, posters), videos/ (60fps mp4),
                      source/ (full-size design exports, git-ignored, local only)
docs/                 notes and README screenshots
scripts/organize.py   the folder rules; .githooks/pre-commit runs it before every commit and
                      .github/workflows/structure.yml on every push
```

All pages sit at `frontend/`'s top level, one level only (2026-11-04 cleanup: src/work/, src/sections/,
assets/videos/ and the unused images were deleted; they're in git history if needed). Keep it
that way: a new page goes at frontend/'s top level, its media in assets/images/<page>/; a project's files go
in assets/projects/<project>/{images,videos}/ and its logo is assets/projects/<project>/logo.svg.
Names are lowercase-with-hyphens. Move files with `python3 scripts/organize.py move OLD NEW`,
which rewrites every reference, and run `npm run check` before reporting a change done. The same day, dead code went too:
the JS blocks and CSS rules for the old menu, custom cursor, project grid, marquee, black
divider/dot grid, tag cloud and cartoon eyes (main.js 1895 → 1355 lines, style.css 1660 →
880). A before/after computed-style diff of every page showed no change. Don't revive them
from git without asking.

Every live page loads, in this order in `<head>`:
1. The inline mobile-redirect script (it must stay the first thing after `<meta charset>`).
2. viewport, title, description, canonical and `og:*` meta tags.
3. Favicons: `logo.svg?v=24` (switches ink/white itself with an in-SVG prefers-color-scheme query),
   `favicon.png?v=24` (media light) and `logo-white.png?v=24` (media dark) as PNG fallbacks,
   `apple-touch-icon.png?v=16`.
4. Google Fonts (one shared `css2?family=…` URL) → `style.css?v=30`.
5. The inline "arrived from inside the site" script, which reads
   `sessionStorage.pageTransition` and adds `pt pt-open` to `<html>`.

At the end of `<body>`: `main.js`, deferred on every page except `index.html`, with
`grainient.js` before it on contact (the Instagram box).

`?v=N` is a manual cache-buster, and every page uses the same number. Bump it on every
page at once when a change has to reach visitors who have the old file cached. Paths
are relative from `frontend/`: `css/`, `js/`, `assets/` (organize.py takes repo paths,
`frontend/assets/...`, and rewrites the pages' shorter ones).

## 3. Shared pieces and adding a page

There are no includes or templates. Each page carries its own copy of the shared
markup, so a shared change has to be made in every file.

- **No grid on any page.** The user removed the 3/33/67/97 grid lines and plus marks
  from every page, home included, so don't add them back unless asked. The grid
  survives only as layout percentages and as the faint
  lines on the page-transition backdrop.
- **Home background**: none since 2026-11-05. The owner removed the grainient (and its
  per-letter white/ink text tinting); home is plain paper and every piece of text, the
  lockup words and logo included, is solid ink. grainient.js now only drives contact's Instagram box.
- **Walkers** (home, `canvas.home-steps`, main.js "Home steps"): shadows of people walking
  under frosted glass, drawn by a WebGL2 shader. Since 2026-12-20 it's two passes, which keeps the
  frame rate at 60 on a 2x screen (before: ~23fps, ~64ms GPU a frame). BODIES draws the soft limbs
  into an RGBA16F grid at 1/3 CSS px (`SMALL = 3`, one walker per channel, so at most 4). FINAL
  adds the crisp soles, light, grain and dither at full resolution. Matched pixel for pixel
  against the old single pass (max diff 2/255). The single pass (`FRAGMENT`) stays as the fallback
  (no EXT_color_buffer_float, or more than 4 walkers). The header tint read is asynchronous
  (PIXEL_PACK_BUFFER plus a fence, picked up by `collect()` a frame or two later): the header's
  whole strip every third frame for the letters, and the logo's patch every frame. Never go back
  to a blocking `readPixels` into an array: it stalled the page 15–100ms a frame. In `sole()`, keep
  the cheap distance early-out first.
- **Header on scroll** (home, main.js "Home scroll"): the header goes up out of its masks with
  the first ~9% of the scroll (`--up`, `html.home-scrolled`). Since 2026-12-20, anywhere further
  down, a scroll back up of 20px brings it back down the same way (`peek`, `html.home-peek`
  makes it clickable and lets the walkers' tint read again). A scroll down of 12px sends it
  away; either way it glides over `PEEK_GLIDE` 0.18s (~0.8s to settle; 0.12 was too quick for the owner) (the owner asked not to have to go back to the top for it).
- **No live 3D on home**: a live three.js astronaut replaced home's walkers on 2026-11-16 and
  was removed by the owner the same day; three.js is not vendored any more.
- **Preloader** (home, 2026-12-20, the owner asked for yannickgregoire.nl's, without its ASCII
  portrait and in this site's fonts; main.js "Preloader", style.css "Preloader"): a black page (a white
  paper sheet was tried the same day; the owner went back to black; html.preload from the head, then one
  .preload-canvas). Every header letter (the logo's V/C too), in white at text size, slides up into the
  window's foot from below as one row (the owner wanted it to come in first, then start); the black
  slides up off the window, showing the walkers, and each letter turns ink as its edge passes; then the letters grow
  into ONE EVEN ROW across the window, every letter the same width and full height, a gap between
  words (the owner: all the same size, so each word reads; punctuation keeps its shape, a capital's
  size, on the line, or commas read as 9s), then squash into their header places and the real
  header takes over (~3s; the owner asked for it faster than the first ~5.3s, then for one connected motion and a grow that is smooth, not too fast: 500ms a letter on a sine ease; the slide-in slower (700ms) and easing in and out, not shooting up and creeping to a stop, so each step now starts before the last one settles, with no pause at full height). Drawn on a canvas every frame: CSS-scaled copies stuttered (67ms
  frames). The walkers wait (html.preload-hold) under the sheet. Fresh visits only: not with
  pt-open / journey-out / view-back, a #room hash, or reduced motion. The scramble makes the links'
  letters `.home-ch` too, so the logo's are `.home-logo .home-ch`. From 2026-11-16 until then there was none;
  before that, in turn: a ning-h.com-style count (black, then white), a black wind-up robot
  (SVG, then Blender sprites), Blender-sprite astronauts, and a React Three Fiber 3D astronaut
  in deep space (with a standalone space.html and an r3f/ build). All removed by the owner,
  with their files (the Blender scripts too; Blender itself is still in ~/Applications). Ask
  before adding a preloader, a build step or a 3D library again.
- **No lockup** (2026-11-05): the owner removed the bottom-centre WHO IS / CONTACT · JOURNEY /
  WORK/LAB lockup (and its intro) after removing its logo. Home is now just a header line: the name (top
  left) with "WORK," (lab.html; comma included) and "PLAYGROUND," (plain text, no page yet; a size down at 2rem, capitals topping out level with the rest) 4rem after it (WORK, big: Space Grotesk 500 3rem, capitals topping out at 16px like the rest) 4rem after it, and JOURNEY, ABOUT, CONTACT, then the time (top right). JOURNEY is a plain link to
  journey.html. ABOUT and CONTACT (`[data-pop]`,
  aria-controls names the pop-up) open #whois and #contact-pop in place, over the same frosted
  layer; one main.js module ("Pop-ups (home)") drives both. Ask before adding other navigation.
- **No hero mark**: a big 3D glass VC (after guglieri.com's "nu") was built and
  then removed at the user's request. Don't bring it back unless asked.
- **No menu on home** (yet): the user removed the orage.studio-style menu again, so
  home is just the time and the lockup. Inner pages are only reachable by URL
  until a menu returns, so ask before adding one.
- **Header** (home): one line, in order: `.home-name.home-logo`, the logo (since 2026-12-20, in place of
  the plain-text VUTHY CHEAM): the VC mark alone inlined as SVG (the owner had the name beside it
  removed; aria-label keeps "Vuthy Cheam"), as tall as WORK's capitals
  (2.125rem, 34px; top 18px, foot on their baseline, measured; 2.2rem stood 1px above them), V and C each a
  `.home-ch` span cut to shape by a CSS mask, so each goes up out of the mask on scroll like the
  letters. It goes white over a walker's shadow **pixel by pixel**, not as a whole (the owner asked
  that it always read, on dark too): "Home steps" lays a `.logo-light` canvas in each piece and
  paints it white where the glass behind is darker than mid-grey, from its own small read of the
  logo's patch every frame. A shadow crossing the mark splits it along the shadow's edge. Without
  WebGL it simply stays ink. Not `backdrop-filter`: it can't be checked in Safari (headless WebKit
  draws none), and inside the fixed header a mask or clip-path above can cut it off; the header scramble skips it (`:not(.home-logo)`) · `.home-work`
  "WORK," (link to lab.html; Space Grotesk 500 3rem) · `.home-playground` "PLAYGROUND," (link to
  playground.html; 2rem) · `.home-nav` JOURNEY (journey.html) · ABOUT (`.home-about`, opens
  #whois) · CONTACT (opens #contact-pop) · `.time-badge` (`#bkk-time`, 6px dot). No margins
  between them: the header's justify-content:space-between pins the name top left and the time
  top right and spreads everything between at equal gaps (the owner asked for equal spacing).
  Small items: mono 0.8125rem, 500, 0.03em tracking, uppercase, margin-top .275rem; the big
  words' margin-tops are tuned so every word's capitals top out at 17px (measured). Hover only
  decrypts the links (no colour change; the owner asked for none) (main.js "Header link scramble": work-list glyphs, 14 steps
  × 40ms, width held during the run so the spread line never shifts, commas kept, real word in
  aria-label; off under reduced motion).
- **Body class**: every page, home included, starts as `loaded`, which shows its
  `.reveal` elements immediately. The old white progress-bar preloader is gone; the home
  page's only intro is the lockup's.
- **Space** (2026-11-16, the owner's sketch): the whole site is one plane inside home, no page
  loads: journey above home, work (lab.html) left, playground right, about below, contact below
  playground (right of about). main.js "Space" (home, top window only) puts each page in a
  `.room-panel` the size of the window, as a frame of `page.html?room` (loaded when first
  wanted), laid round home. Going to a room moves home's own layers (every body child but the
  panels) and the panels by their `translate`, at once. Home's JOURNEY link and the pop-ups'
  links to room pages go there in place, and a room's [CLOSE] posts {room:'go', to:'index'} to
  home (the room-embed module). The address keeps the room (#journey), and opening
  index.html#playground starts there. The walkers wait while home's away (html.away). The inner
  pages still work on their own, with their own [CLOSE] to home. The map is ROOMS in "Space".
  **No edge navigation and no slide** (2026-12-20, the owner removed both): the sides and
  corners of the window lead nowhere, and changing room is an instant cut. A galaxy/scope home
  with a hyperspace jump was tried the same day and reverted; don't bring any of these back
  unless asked.
- **No page transition** (2026-11-05): the owner removed the View Transitions slide (old page
  sinking, new page rising), so changing page is an instant cut. Pages arrived at from inside
  the site still skip their `.reveal` fade-ins (`pt-open`). main.js still prefetches pages on
  hover (Speculation Rules) so clicks open fast. Don't add a transition back unless asked.
- **In-site flag**: the `===== Arriving from inside the site =====` module in main.js
  sets `sessionStorage.pageTransition` on internal link clicks, and the next page's
  head script turns it into `html.pt-open` (`.reveal` won't re-fade). It's harmless now
  that there's no preloader; keep the head script consistent across pages.

**Adding a page:** copy the closest existing page (`about.html`, `journey.html` or
`lab.html`, all in frontend/) and keep its head as it is.
Change the title, description, canonical and `og:url`; fix relative paths if the depth
changed; keep the header and deferred `main.js`; then ask the user how it should be linked (home has no menu
right now). Page-specific JS goes in a new IIFE at the
end of `main.js` that returns early if its element isn't on the page (see §5).
`sitemap.xml` lists only `/`, so ask before adding pages to it.

## 4. Names for the pieces of the design

Use these words with the user, and confirm a name before relying on one marked (?).

| Say | Code | What it is |
|---|---|---|
| cells, "row 2 column 3" | — | the 3×3 grid of percentages code comments still position things by |
| logo | `assets/icons/*` (tab icon, og:image; not on any page) | since 2026-12-20 the VC monogram from the owner's brief, Bauhaus-flat, #111111 on white: V a solid right triangle (flat top, vertical right edge, diagonal from top-left to a point at bottom right, width half its height), a 6-unit gap (mark 100 tall), C the left half of a thick ring cut by a vertical line on its right, hole radius 0.38 of the outer (50 -> 19). Mark 106x100. The lockup adds "Vuthy Cheam" in Jost SemiBold (600), outlined to paths, caps 40% of the mark, centred on it, 34 units after it. Replaced the two-blade V (2026-11-06) |
| tab icon | `logo.svg`, `favicon.png`, `logo-white.png`, `favicon.ico` (transparent, the mark filling the width; #111111 in light mode, white in dark) | the browser-tab icon |
| time badge | `.time-badge`, `#bkk-time` | `BKK[TH] 1:20:31 PM` plus a dot |
| close button | `.close-btn` | `[CLOSE]` top-left on inner pages |
| contact boxes / rail | `.contact-boxes`, `.contact-box` | horizontally scrolling boxes on contact. Sticky, after cathydolle.com: the wheel glides (GLIDE 0.12s), and 160ms after input stops the nearest box glides to the page's middle (measured on screen; offsetLeft reads 32px off) and holds through the 0.4s resize. Touch follows the finger, and release momentum picks the box. Position is kept as a fraction (`pos`) because scrollLeft rounds. Locked during the opening intro (`.is-intro`): JS swallows wheel and touch, and CSS sets overflow:hidden and touch-action:none. The intro starts straight away (there is no page transition to wait for) and runs ~3.3s (main.js "Contact boxes intro"; the owner asked for it faster three times) |
| Instagram gradient | `.contact-box[data-label="Instagram"]` | 7th contact box: its own Grainient (Instagram colours, wander, speed 16, flow 2.4) mounted by main.js; contact.html loads grainient.js; the CSS `insta-flow` is the fallback (off under `.is-lit`) |
| Threads line | `.threads-mark` / `.threads-line` | 6th contact box: the Threads logo as one traced SVG line (pathLength 1), drawn on toward centre and off past it via stroke-dashoffset; run is 1.6 box-widths, and the line trails the scroll (TRAIL 0.45s) |
| work list / work rows | `.work-list`, `.work-row` | project rows on lab.html; `.work-preview` shows the logo on hover, on the hovered row's line (main.js sets its top) in the page's middle. On lab.html each name is followed by its kind of work in brackets (`.work-kind`, e.g. [UI/UX], [AI/ML]) inside a `.work-lead` wrapper. It's a sibling, not a child, of `.work-name` because the scramble rewrites textContent. Every logo is 3rem tall: logo files are trimmed to the mark with no transparent margin, so a new logo must be trimmed too |
| Journey / Lab pages | `journey.html`, `lab.html`, `.work-page`, `.is-centred` | two separate pages: journey.html is the Journey page, just "COMING SOON" in the window's dead centre; Lab has no title, only the list, also centred (`.is-centred`). Add only entries the owner supplies; don't invent any |
| pixel field | `.pixel-bg`, `body.journey` | journey.html only, after thibaud.film: a canvas with one pixel per 45px cell, scaled up unsmoothed. Dark colours only: a near-black base with 8 drifting colour clouds (greys, oxblood, brown, olive, navy), each wandering in its own direction and wrapping at the edges. Single cells flicker, rows slip sideways and blocks flash another tint. Steps at ~12fps, and reduced motion gets one still frame. The page's text is light there (`body.journey`). Keep the tints dark; the brightest cell is ~#42 |
| decrypting text | `[data-decrypt]`, `.sr-only` | journey.html's and playground.html's COMING SOON, big (clamp 1.5rem–3rem, mono so the width never moves). It loops: decode left to right through random glyphs (~1.2s), hold ~3.2s with the odd letter glitching for a frame, scramble back (~0.75s). The real text sits in a `.sr-only` copy, and the churning copy is `aria-hidden`. Reduced motion shows plain text |
| About pixels | `.whois-pixels` canvas in #whois, main.js "About pixels", `panel.exit` | after cipher.tv/about (the owner's screenshot), read correctly the second time: the BLACK is the blocks. On ABOUT opening, #0b0b0b 18px blocks appear IN PLACE (flat 2D; the owner rejected flying in along radial lines as looking 3D), in order of how far in from the nearest window edge they sit (30% random), so the black builds from every side and corner inward over 900ms and fills the window up to a ragged tilted (-12°) oval round the bio + note + avatar box (half-width ×1.25 + 44px, half-height ×1.6 + 90px; open inside r 0.85, ragged band to 1.15; nothing ever lands within 48px of the content box — the owner wants distance). The veil underneath stays the light frost. While open, every 300ms 8 ragged-band blocks actually change (on↔off, re-rolled until different; the owner first wanted it subtle, then asked for more and faster). Closing: the Pop-ups module calls `panel.exit()`, which takes the blocks away in reverse, innermost first, back out to the edges (600ms), and only then the pop-up closes. Reduced motion: blocks just there, leave at once |
| ink flame | `.whois-avatar` (inline SVG: `.flame`, `.flame-body`, `.flame-eye` ×2, `.flame-mouth`), main.js "About face" | since 2026-12-21, right of the bio in ABOUT, 12rem square: an original ink flame with white eyes (the owner sent someone else's fireball logo as a reference; this is our own design in that spirit, not a copy). Redrawn every frame while ABOUT is open, burning like fire, all of it (since 2026-12-23; the owner asked for the whole face to be fire, not a ball with fire hair): the body (`headPath`) is a flame shape, round below and drawing in to a point above, its edge licked by waves running up both sides from the base, and seven tongues (`TONGUES`), each its own teardrop flame rooted in it (two flaring off the sides at cheek height, two low on the shoulders, three tall; the `side` ones tapered at the root), unioned by fill: each shoots up and drops back unevenly (smooth value `noise`, not sines), sways, and has a ripple running up its spine from root to tip; every 0.25–0.8s a little teardrop flame (`.flame-sparks`) breaks off one of the three tall tips, rises and burns out; the whole flame bobs and rocks from its base. Since 2026-12-22 it also drifts toward the cursor (up to `REACH_X` 28 / `REACH_Y` 18 units, ~27px, full reach once the cursor is 300px away, on a spring KP 60 / DP 12.5, ~0.5s; raised from 11 / 7 and 38 / 10.5 on 2026-12-23, the owner wanted it to follow more), tilting into the move, its tongues trailing behind by its speed (`DRAG`, at most `DRAG_MAX`), and the eyes look that way (up to 7 / 5 units). Smoothness: eyes are Catmull-Rom curves through 48 points; the body's 3-unit stroke in its own ink rounds the tongue tips. Every 80px of cursor travel (at most every 260ms) picks a random different face from 14 (`FACES`: fierce, calm, happy, wow, sleepy, sad, squint, left, right, up, smug, wink, doubt, furious); when the cursor stops, the face holds (the flicker goes on). Faces morph, never swap: each eye is an ellipse cut by a slanted top lid and a bottom lid that bows into a smile, the mouth a lens (line, smile, frown or O), and every number rides a spring (K 170, DAMP 23, ~0.35s), so a change caught halfway turns from where it is. Opens fierce. Leaving ABOUT (since 2026-12-23; a slow burn-out, an explosion into ash, then a burst whose shards landed on the black blocks as pixels came first; the owner then asked for the vanishing to go and the fire to fly off freely, out of the window): `panel.exit` is wrapped here. The words fade (`.whois-copy.is-leaving`, 0.15s; the class sits on the words because About pixels restarts on ANY class change on the panel); at `LEAVE_AT` 60ms the flame crouches for `WIND_MS` 150 (a bouncy squash spring `K_SQ` 420 / `D_SQ` 16, face squint) ; then it springs up (face happy) and flies for `FLY_MS` 850 along a route planned in window px as it leaves (`plan()`): up off its spot to a point above (either side), round the opening in a wide turn (110–160°) to a second point, both kept 110px inside the window, then away round the turn out past the edge that way, 220 units beyond it so none of it shows; a centripetal Catmull-Rom curve, flown slow to fast (0.35t + 0.65t³ of its length). Random each time. It flies as a flame, not a stiff sprite (the owner's ask): it flutters across its route (noise, up to ~13 units), stretches along its way (up to 30%, breathing), its tongues stream back on a lagging, overshooting `wind` spring (K 90 / D 11) so they whip round on turns (far more drag than at rest), its edge licks wild and flickers faster, its face (`.flame-face`) slides up to 7 units toward the front and looks ahead, and it leans a little into the move (up to 24°). It flies BEHIND the black blocks: `.whois-pixels` has z-index 1, over the words and the flame (the blocks never cover the words). It sheds little teardrop flames (`.flame-trail`, under the flame and outside its transform) every `SHED` 6 units, from behind it and across its width, rising and burning out in 0.22–0.44s, with an accent ember now and then (`.flame-embers`). The blocks start leaving `BLOCKS_AT` 330ms into the flight, over `BLOCKS_OUT_MS` 460 (About pixels' `panel.exit(ms)`, normally 600); the pop-up closes as the flame leaves the window, ~1.06s after the click. 60fps through it (measured). Cursor moves are ignored while it leaves. It resets 700ms after closing, or at once if reopened sooner. The markup holds its first frame for no JS. Reduced motion: no flicker or bob, faces change at once. Before it the same day: an ink puff with swapped faces; earlier an empty picture box, the cartoon drawing and three generated avatars, all in git history. About pixels keeps its blocks 48px clear of it like the words |
| Who is / contact pop-ups | `.whois` (shared style), `#whois`, `#contact-pop` (`.whois-contact`: an `<iframe class="contact-frame">` of `contact.html?embed`, loaded fresh on every open so the boxes' intro replays, unloaded 0.6s after closing; `?embed` sets `html.embed` in contact.html's head, which makes html/body/.contact transparent and hides [CLOSE]; closing plays an exit first: the parent posts `'pop-exit'` into the frame (or the frame starts it itself on a click in empty space or Esc), the boxes draw in to the viewport centre and shrink away (620ms, outer first, 35ms stagger) with the ticks fading, then the frame posts `'pop-close'` and the parent fades the blur (1.5s fallback if the frame never answers). While `.contact-boxes.is-intro` is set every click is swallowed (the owner wants the intro unclickable; Esc still closes, at once). Clicking a box does that box's thing: each opens in a new tab; LinkedIn, X, Threads, Instagram and Resume/CV are still `href="#"` (address not given yet) and do nothing when clicked (same-origin check), handled by the Pop-ups module), `[data-pop]` openers, `html.whois-open` | home only, after cathydolle.com's about: WHO IS opens a frosted layer over the WHOLE page (z 9998, above the header): blur 1.5px under a 50% paper tint, so the background, header, HUD and lockup show through soft. A small sharp text block pops up (rise + scale, overshoot), centred in the window and centre-aligned, with just the bio and availability; the owner removed the role line and the links. A click anywhere or Esc closes it. Home is plain paper now, so the tint mainly softens the lockup and header behind it. The content comes from the site; don't add claims the owner hasn't given, and there are no pronouns in the bio |

## 5. Styles and scripts

**CSS** (`frontend/css/style.css`)
- Tokens in `:root`: `--paper #FDFDFD`, `--ink #17181C`, `--accent #B4371F`, `--sans`
  (a monospace stack: ui-monospace, SF Mono, …; all body text is mono), `--header-h`.
  Use the tokens. These colours are written out directly by convention: grid rule
  `#dfe2e5`, plus marks `#b3b9bf`, logo ink `#0E0F12`.
- Hand-formatted in the existing style: two-space indent inside the file, compact
  `prop:value;` with no space after the colon, several short declarations on one line.
- Class names are short, hyphenated, and scoped by page or feature (`.cell-ai-rest`,
  `.work-row`, `.whois-avatar`); state classes go on `body`/`html`
  (`loaded`, `is-lit`, `menu-open`, `pt-*`).
- Major blocks start with a `/* ===== Name ===== */` header. Comments explain *why*
  (the stacking context, the handoff that has to match), and that density is the norm.
- Position things against the grid in percentages (3/33/67/97 horizontally, 33/67
  vertically) rather than centring them in a container.
- Sizes are rem, with vh for anything that has to follow the grid rows.

**JS** (`frontend/js/main.js`)
- One IIFE per feature: `(function(){ const el = document.getElementById('x'); if (!el) return; … })();`.
  Always guard, because the same file runs on every page.
- Plain ES2015+ with no modules or imports. Use the Web Animations API (`el.animate`)
  or rAF for motion.
- Only animate `transform` and `opacity` for anything that has to stay aligned with
  other moving parts, and put colour/height on a separate `animate()` call. Mixing
  them pushes the animation onto the main thread, and pieces drift apart during load
  (this once pulled the plus arms off the lines in a since-removed intro).
- Text "scramble" effects share a glyph-cycling pattern (a `GLYPHS` string plus
  ticks), so reuse it instead of inventing a new one.

## 6. Checking how a change looks

The user previews with VS Code Live Server, which can serve stale CSS, so hard-reload
before trusting what it shows. To check a change yourself:

```bash
python3 -m http.server 8765 --directory frontend >/dev/null 2>&1 &   # from the repo root (npm run dev uses 8000)
cd "$SCRATCH"                                      # playwright-cli writes .playwright-cli/ into the cwd; keep it out of the repo
playwright-cli open http://localhost:8765/
playwright-cli resize 1440 900
playwright-cli eval "() => new Promise(r => setTimeout(r, 2500))"   # home: let the lockup intro finish (~2.5s)
playwright-cli screenshot --filename="$SCRATCH/home.png"
playwright-cli console          # should report 0 errors
playwright-cli close; pkill -f "http.server 8765"
```

- `playwright-cli` is installed globally. Its agent guide is at
  `$(npm root -g)/@playwright/cli/node_modules/playwright-core/lib/tools/skills/playwright-cli/SKILL.md`;
  read it for hover, mousemove, set-reduced-motion and video-start. Use `hover` for the
  work rows.
- Headless browsers match the redirect's bot regex, so they aren't sent to desktop-only.
- For animations, freeze frames in-page: `document.getAnimations()` → `.pause()` → set
  `currentTime`, then measure with `getBoundingClientRect()` or screenshot. Static
  frames can look right when live playback isn't (main-thread stalls), so for motion
  bugs also record real frames (`video-start`) or block the main thread on purpose.
- Look at every screenshot before reporting, and show it to the user.

## 7. Leave what's built alone

- Don't restyle, rename, reformat or refactor working parts unless asked, even ones
  that look odd. Most oddities have a reason in a nearby comment: a stacking context,
  a sub-pixel offset, a handoff that has to match.
- Things that are coupled; change one and you must change the other:
- Don't change the copy (menu labels, contact details) without being asked.

## 8. Working with the user

- Ask before big design changes: new layouts, palette or font changes, new motion
  systems, or removing a feature. Small asked-for tweaks (move it down a bit, make it
  bigger) are fine to just do, then report the value you picked and where to change it.
- Keep diffs small and local: touch only the files the request needs, and match the
  surrounding code and comment voice.
- Show a screenshot (or frozen frames for motion) of the result. Say what you couldn't
  verify.
- Report outcomes plainly, with file:line links, and finish with whether anything was
  committed (by default, nothing is).
